import { cellNumber, kept, low, mean, namer, numbers, squash } from "./kit";
import type { Material, Table } from "./types";
import type { Col } from "../table";

/**
 * Tables of named things with a score on each of two scales that people cross on purpose: how likely and how serious, how important and how well done,
 * how much power and how much interest. The two headings have to be such a pair, and every thing has to have a name, or nothing is offered: any two columns of
 * numbers can be crossed, and a cross over two that weren't meant for it says nothing.
 */

/** Where a thing stands: the across scale first, then the upright one. "*" is either. */
export type Spot = `${"h" | "l" | "*"}${"h" | "l" | "*"}`;
export const CORNERS: readonly Spot[] = ["lh", "hh", "ll", "hl"];
/** What being somewhere is called, and how a sentence says it: "5 of the 12 risks are likely and serious". */
export type Said = { label: string; one: string; many: string };
type Ends = { hi: string; lo: string };
export type Pair = {
  id: string;
  /** The corner such a grid is usually drawn for. */ hot: Spot;
  say: (at: Spot, X: string, Y: string) => Said;
  /** The words a title may use for each end of each scale. */ xh: RegExp;
  xl: RegExp;
  yh: RegExp;
  yl: RegExp;
  x: RegExp;
  y: RegExp;
  /** Any numbers will do, not only scores. */ free?: boolean;
};

const TAIL = "(?:\\s*(?:score|rating|rank|level|mark|\\(.*\\)|,.*|out of \\d+|\\d+\\s?(?:-|to|\\u2013)\\s?\\d+|/ ?\\d+))*$",
  whole = (w: string) =>
    new RegExp(
      `^(?:(?:the|average|mean|avg|overall|perceived|current|inherent|gross|raw|initial|level of|degree of|their|before controls|pre-mitigation)\\s+)*(?:${w})${TAIL}`,
      "i",
    );
const be = (label: string, rest = label): Said => ({
    label: label.charAt(0).toUpperCase() + label.slice(1),
    one: `is ${low(rest)}`,
    many: `are ${low(rest)}`,
  }),
  have = (label: string, rest: string): Said => ({ label, one: `has ${rest}`, many: `have ${rest}` });
/** How bad a risk would be, by what its column is called. */
const harm = (Y: string): Ends =>
  /sever/i.test(Y)
    ? { hi: "severe", lo: "mild" }
    : /cost|loss|£/i.test(Y)
      ? { hi: "costly", lo: "cheap" }
      : /harm|damag/i.test(Y)
        ? { hi: "harmful", lo: "harmless" }
        : { hi: "serious", lo: "minor" };
const doing = (X: string): Ends =>
  /satisf/i.test(X)
    ? { hi: "satisfying", lo: "disappointing" }
    : /quality/i.test(X)
      ? { hi: "good", lo: "poor" }
      : /rating|score/i.test(X)
        ? { hi: "rated high", lo: "rated low" }
        : { hi: "done well", lo: "done badly" };
export const other = (n: string): string => squash(n.replace(/^.*?\b(?:to|for|on)\b\s+(?:the\s+|our\s+)?/i, "").replace(/\([^)]*\)/g, " "));

export const PAIRS: readonly Pair[] = [
  {
    id: "risk",
    hot: "hh",
    x: whole(
      "(?:likelihood|probability|chance)(?: (?:in|per|over|each) (?:a |any |one |the )?(?:year|month|week|day|season|project))?|(?:annual|yearly) (?:likelihood|probability|chance)|likelihood of (?:it )?(?:happening|occurring|occurrence)|how likely(?: is it| it is)?|(?:risk|threat|hazard) (?:likelihood|probability)|chance of (?:it )?(?:happening|occurring)|probability of (?:occurrence|happening)",
    ),
    y: whole(
      "impact|(?:risk|threat|hazard) (?:impact|severity)|how (?:bad|serious|severe)(?: is it| it is| it would be)?|severity|consequences?|seriousness|harm|cost|loss|damage|(?:cost|impact|severity|loss|damage) if it (?:happens|happened|did)|how (?:bad|serious|severe)(?: it would be| would it be| is it)?|(?:financial |cost )?(?:impact|loss|cost)",
    ),
    free: true,
    say: (at, X, Y) => {
      const { hi, lo } = harm(Y);
      return be(
        {
          hh: `likely and ${hi}`,
          lh: `${hi} but unlikely`,
          hl: `likely but ${lo}`,
          ll: `unlikely and ${lo}`,
          "h*": "likely",
          "l*": "unlikely",
          "*h": hi,
          "*l": lo,
          "**": "scored",
        }[at],
      );
    },
    xh: /(?<!un|less |least |not )\blikely\b|\bprobable\b|\bhigh likelihood\b/i,
    xl: /\bunlikely\b|\bless likely\b|\bleast likely\b|\brare\b|\blow likelihood\b/i,
    yh: /\bserious\b|\bsevere\b|\bcostly\b|\bharmful\b|\bdamaging\b|\bhigh[- ]impact\b|\bexpensive\b|\bbig(?:gest)? impact\b|\bbad\b/i,
    yl: /\bminor\b|\bmild\b|\bcheap\b|\bharmless\b|\blow[- ]impact\b|\bsmall impact\b/i,
  },
  {
    id: "urgent",
    hot: "hh",
    x: whole("urgency|urgent|how urgent(?: is it| it is)?"),
    y: whole("importance|important|how important(?: is it| it is)?"),
    say: (at) =>
      be(
        {
          hh: "urgent and important",
          lh: "important, not urgent",
          hl: "urgent, less important",
          ll: "neither urgent nor important",
          "h*": "urgent",
          "l*": "not urgent",
          "*h": "important",
          "*l": "less important",
          "**": "scored",
        }[at],
        { hh: "both urgent and important", lh: "important but not urgent", hl: "urgent but less important" }[at as "hh"],
      ),
    xh: /(?<!not |less |nor )\burgent\b/i,
    xl: /\bnot urgent\b|\bless urgent\b|\bcan wait\b/i,
    yh: /(?<!less |not |nor |un)\bimportant\b|\bmatter(?:s|ed)? (?:most|more)\b/i,
    yl: /\bless important\b|\bunimportant\b|\bnot important\b/i,
  },
  {
    id: "deliver",
    hot: "lh",
    x: whole(
      "performance|satisfaction|satisfied|quality|delivery|how well(?: it is| it's| is it)? (?:done|delivered)|how well (?:we|they|it) (?:do|does|did)(?: it)?|how satisfied|(?:customer |visitor |user |student |patient )?(?:satisfaction|performance)|performance (?:rating|score)|rating",
    ),
    y: whole(
      "importance|how important(?: is it| it is)?|importance to (?:customers|visitors|users|students|patients|them|people)|how much it matters",
    ),
    say: (at, X) => {
      const { hi, lo } = doing(X);
      return be(
        {
          hh: `important and ${hi}`,
          lh: `important but ${lo}`,
          hl: `${hi}, less important`,
          ll: `${lo}, less important`,
          "h*": hi,
          "l*": lo,
          "*h": "important",
          "*l": "less important",
          "**": "scored",
        }[at],
        { hl: `${hi} but less important`, ll: `${lo} and less important` }[at as "hl"],
      );
    },
    xh: /\b(?:well|satisf(?:ying|ied|ies)|strong(?:est)?|good|best|high marks|rated high)\b/i,
    xl: /\b(?:bad(?:ly)?|poor(?:ly|est)?|disappoint\w*|weak(?:est)?|worst|falls? short|fell short|lets? (?:them|people|visitors|customers) down|low marks|rated low|under-?perform\w*|failing)\b/i,
    yh: /(?<!less |not |un|least )\b(?:important|care most|valued?)\b|(?<!don't |doesn't |didn't |not |hardly |barely )\bmatter(?:s|ed)?\b(?! (?:less|least|little))/i,
    yl: /\b(?:less|least|not) important\b|\bunimportant\b|\bmatters? (?:less|least)\b/i,
  },
  {
    id: "holders",
    hot: "hh",
    x: whole("interest(?: (?:in|on) (?:the |our |this )?\\S+)?|how interested"),
    y: whole(
      "(?:power|influence) (?:on|over|in) (?:the |our |this )?\\S+|power|influence|authority|power or influence|power/influence|influence/power|power and influence",
    ),
    say: (at, X, Y) => {
      const inf = /influence/i.test(Y) && !/power/i.test(Y),
        a = inf ? "influential" : "powerful",
        n = inf ? "influence" : "power";
      return be(
        {
          hh: `${a} and interested`,
          lh: `${a}, little interest`,
          hl: `interested, little ${n}`,
          ll: `little ${n} or interest`,
          "h*": "interested",
          "l*": "not very interested",
          "*h": a,
          "*l": `short of ${n}`,
          "**": "scored",
        }[at],
        { lh: `${a} but not very interested`, hl: `interested but short of ${n}`, ll: `short of ${n} and of interest` }[at as "lh"],
      );
    },
    xh: /(?<!not |un|little |nor )\binterest(?:ed)?\b(?! in)/i,
    xl: /\b(?:not (?:very |much )?interested|uninterested|little interest|low interest|don't care)\b/i,
    yh: /\b(?:powerful|influential|most power|high power)\b/i,
    yl: /\b(?:little|low|short of|no) (?:power|influence)\b/i,
  },
  {
    id: "growth",
    hot: "hh",
    free: true,
    x: whole("(?:relative )?market share|share|(?:relative )?share of (?:the )?market"),
    y: whole("(?:annual |yearly |market |sales |revenue )*growth(?: rate)?|(?:annual |yearly )?growth(?: in (?:sales|revenue|market))?"),
    say: (at) =>
      have(
        {
          hh: "Fast growth, large share",
          lh: "Fast growth, small share",
          hl: "Slow growth, large share",
          ll: "Slow growth, small share",
          "h*": "Large share",
          "l*": "Small share",
          "*h": "Fast growth",
          "*l": "Slow growth",
          "**": "Placed",
        }[at],
        {
          hh: "fast growth and a large share",
          lh: "fast growth but a small share",
          hl: "a large share but slow growth",
          ll: "slow growth and a small share",
          "h*": "a large share",
          "l*": "a small share",
          "*h": "fast growth",
          "*l": "slow growth",
          "**": "a place",
        }[at],
      ),
    xh: /\b(?:large|big|high|largest|biggest|leading|dominant)\b[^,.]*\bshare\b|\bmarket leaders?\b/i,
    xl: /\b(?:small|low|smallest|tiny|little)\b[^,.]*\bshare\b/i,
    yh: /\b(?:fast(?:er|est)?|quick(?:ly|est)?|rapid(?:ly)?|high|strong)\b[^,.]*\bgrow\w*|\bgr[eo]w\w* (?:the )?(?:fast(?:est|er)?|quick(?:ly|est)?|rapidly|strongly)\b/i,
    yl: /\b(?:slow(?:er|est|ly)?|low|weak)\b[^,.]*\bgrow\w*|\bgr[eo]w\w* (?:the )?slow\w*|\bshrink\w*|\bflat\b/i,
  },
  {
    id: "effort",
    hot: "lh",
    x: whole("effort|difficulty|complexity|work needed|time needed|effort needed|effort required"),
    y: whole("impact|value|benefit|reward|pay-?off|gain|(?:user|customer|business|expected) (?:impact|value|benefit)"),
    say: (at, X, Y) => {
      const e = /difficult|complex/i.test(X),
        y = /value/i.test(Y) ? "value" : "gain",
        a = { h: e ? "hard to do" : "much effort", l: e ? "easy to do" : "little effort", "*": "" },
        w = at[0] as "h",
        v = at[1] === "h" ? `Big ${y}` : `Small ${y}`,
        sn = at[1] === "h" ? `a big ${y}` : `a small ${y}`;
      const g = (label: string, rest: string, more = ""): Said => ({
        label,
        one: `gives ${rest}${more && ` and is ${more}`}`,
        many: `give ${rest}${more && ` and are ${more}`}`,
      });
      return at[1] === "*"
        ? e
          ? be(a[w])
          : { label: at[0] === "l" ? "Little effort" : "Much effort", one: `takes ${a[w]}`, many: `take ${a[w]}` }
        : at[0] === "*"
          ? g(v, sn)
          : e
            ? g(`${v}, ${a[w]}`, sn, a[w])
            : g(`${v}, ${a[w]}`, `${sn} for ${a[w]}`);
    },
    xh: /\b(?:hard(?:est)?|difficult|a lot of (?:effort|work)|much effort|most effort|high[- ]effort)\b/i,
    xl: /\b(?:easy|easiest|little (?:effort|work)|low[- ]effort|least effort|quick(?:est)? wins?|simple)\b/i,
    yh: /\b(?:big(?:gest)?|high|most|large|great)\b[^,.]*\b(?:gain|value|impact|benefit|reward|pay-?off)\b|\bquick wins?\b/i,
    yl: /\b(?:small|little|low|least)\b[^,.]*\b(?:gain|value|impact|benefit|reward|pay-?off)\b/i,
  },
  {
    id: "ease",
    hot: "hh",
    x: whole("ease|feasibility|how (?:easy|feasible)(?: it is| is it)?|ease of (?:doing it|implementation|use|delivery)"),
    y: whole("impact|value|benefit|desirability|reward|pay-?off|gain|(?:user|customer|business|expected) (?:impact|value|benefit)"),
    say: (at, X, Y) => {
      const y = /value/i.test(Y) ? "value" : /desir/i.test(Y) ? "appeal" : "gain",
        v = at[1] === "h" ? `big ${y}` : `small ${y}`,
        e = at[0] === "h" ? "easy to do" : "hard to do";
      return at[1] === "*" ? be(e) : at[0] === "*" ? have(v.charAt(0).toUpperCase() + v.slice(1), `a ${v}`) : be(`${e}, ${v}`, `${e} with a ${v}`);
    },
    xh: /\b(?:easy|easiest|feasible|simple|quick wins?)\b/i,
    xl: /\b(?:hard(?:est)?|difficult|infeasible)\b/i,
    yh: /\b(?:big(?:gest)?|high|most|large|great)\b[^,.]*\b(?:gain|value|impact|benefit|appeal|reward)\b|\bquick wins?\b|(?<!un|not |least |less )\b(?:wanted|desirable|appealing)\b/i,
    yl: /\b(?:small|little|low|least)\b[^,.]*\b(?:gain|value|impact|benefit|appeal|reward)\b/i,
  },
  {
    id: "worth",
    hot: "lh",
    x: whole("cost|price"),
    y: whole("benefit|value|quality|usefulness|(?:user|customer|expected) (?:value|benefit)"),
    say: (at, X, Y) => {
      const x = /price/i.test(X) ? "price" : "cost",
        y = low(squash(Y.replace(/\(.*?\)|score|rating|,.*$/gi, " "))) || "benefit",
        w = { h: "high", l: "low", "*": "" },
        c = (t: string) => t.charAt(0).toUpperCase() + t.slice(1),
        b = `${w[at[1] as "h"]} ${y}`,
        a = `${w[at[0] as "h"]} ${x}`;
      return at[1] === "*" ? have(c(a), `a ${a}`) : at[0] === "*" ? have(c(b), b) : have(`${c(b)}, ${a}`, `${b} at a ${a}`);
    },
    xh: /\b(?:dear(?:est)?|expensive|costly|high (?:cost|price))\b/i,
    xl: /\b(?:cheap(?:est)?|low (?:cost|price)|inexpensive)\b/i,
    yh: /\b(?:high|big(?:gest)?|good|best|great(?:est)?)\b[^,.]*\b(?:benefit|value|quality)\b/i,
    yl: /\b(?:low|small|poor|little|worst)\b[^,.]*\b(?:benefit|value|quality)\b/i,
  },
  {
    id: "both",
    hot: "hh",
    x: /^(?:importance|significance|impact|relevance) (?:to|for|on) \S/i,
    y: /^(?:importance|significance|relevance) (?:to|for) \S/i,
    say: (at, X, Y) => {
      const a = low(other(X)),
        b = low(other(Y)),
        m = (label: string, rest: string): Said => ({ label, one: `matters ${rest}`, many: `matter ${rest}` });
      return (
        {
          hh: m("Matters to both", `to both ${b} and ${a}`),
          lh: m(`Matters more to ${b}`, `more to ${b} than to ${a}`),
          hl: m(`Matters more to ${a}`, `more to ${a} than to ${b}`),
          ll: m("Matters less to both", `less to both ${b} and ${a}`),
          "h*": m(`Matters to ${a}`, `to ${a}`),
          "l*": m(`Matters less to ${a}`, `less to ${a}`),
          "*h": m(`Matters to ${b}`, `to ${b}`),
          "*l": m(`Matters less to ${b}`, `less to ${b}`),
          "**": m("Scored", ""),
        } as Record<Spot, Said>
      )[at];
    },
    xh: /\bboth\b/i,
    xl: /(?!)/,
    yh: /\bboth\b/i,
    yl: /(?!)/,
  },
];
export const pairOf = (id: string): Pair => PAIRS.find((p) => p.id === id) ?? PAIRS[0]!;

/* ---------------- a scale ---------------- */

/** Words that run in one known order. A step may go by several names. */
const LADDERS: readonly (readonly (readonly string[])[])[] = [
  [["low"], ["medium", "moderate", "med", "mid"], ["high"]],
  [["very low"], ["low"], ["medium", "moderate", "med", "mid"], ["high"], ["very high", "extreme", "critical"]],
  [
    ["rare", "remote", "very unlikely", "almost impossible"],
    ["unlikely"],
    ["possible", "moderate", "even chance", "occasional"],
    ["likely", "probable"],
    ["almost certain", "certain", "very likely", "frequent"],
  ],
  [
    ["insignificant", "negligible", "very minor", "trivial"],
    ["minor", "marginal"],
    ["moderate", "serious"],
    ["major", "significant"],
    ["catastrophic", "severe", "critical", "extreme"],
  ],
];
/** `words`, from the lowest step up, where the steps have names. */
export type Rung = {
  lo: number;
  hi: number;
  /** Every step is a whole number, few enough for each to have its own place. */ steps: boolean;
  words?: string[];
  /** A score people give, from a fixed lowest to a fixed highest. */ rated: boolean;
};
export type Values = { v: (number | null)[]; dp: number; unit?: string; rung: Rung };
const upTo = (text: string): number[] =>
  [...text.matchAll(/\b(?:1|one)\s?(?:to|-|\u2013|\u2014)\s?(\d{1,3}|three|four|five|six|seven|nine|ten)\b|\b(?:out of|\/)\s?(\d{1,3}|five|ten)\b/gi)]
    .map(
      (m) =>
        cellNumber(m[1] ?? m[2]!)?.v ??
        ({ three: 3, four: 4, five: 5, six: 6, seven: 7, nine: 9, ten: 10 } as Record<string, number>)[(m[1] ?? m[2])!.toLowerCase()] ??
        0,
    )
    .filter((n) => n >= 3 && n <= 100);
/** Reads cells as steps on a scale: "4", "4 - Likely", "Likely" and "High". */
export function valuesOf(cells: readonly string[], said: string, unit?: string): Values | null {
  const over = cells.map((c) => /^\d+(?:\.\d+)?\s*(?:\/|out of)\s*(\d+)$/.exec(squash(c))?.[1]),
    tail = over.find(Boolean),
    raw = cells.map((c) => squash(tail && over.every((o, i) => o === tail || !squash(cells[i]!)) ? c.replace(/\s*(?:\/|out of)\s*\d+\s*$/, "") : c)),
    full = raw.filter(Boolean);
  if (full.length < 4 || full.length < raw.length * 0.8) return null;
  const words = [...new Set(full.map((r) => r.toLowerCase().replace(/[._]/g, " ")))],
    ladder = LADDERS.find((L) => words.every((w) => L.some((s) => s.includes(w))));
  if (ladder) {
    const step = (r: string) => ladder.findIndex((s) => s.includes(r.toLowerCase().replace(/[._]/g, " "))) + 1,
      own = ladder.map((s, i) => full.find((r) => step(r) === i + 1) ?? s[0]!);
    return {
      v: raw.map((r) => (r ? step(r) : null)),
      dp: 0,
      rung: { lo: 1, hi: ladder.length, steps: true, words: own.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()), rated: true },
    };
  }
  const cut = raw.map((r) => /^(\d{1,2})\s*(?:[-\u2013:=.)]|\()\s*([A-Za-z][A-Za-z ]+)\)?$/.exec(r));
  if (cut.every((m, i) => m || !raw[i])) {
    const names = new Map(cut.flatMap((m) => (m ? [[Number(m[1]), squash(m[2]!)] as const] : []))),
      hi = Math.max(...names.keys(), 5);
    if (hi <= 10)
      return {
        v: cut.map((m) => (m ? Number(m[1]) : null)),
        dp: 0,
        rung: {
          lo: 1,
          hi,
          steps: hi <= 5,
          rated: true,
          ...(names.size === hi ? { words: Array.from({ length: hi }, (_, i) => names.get(i + 1)!) } : {}),
        },
      };
  }
  const nums = raw.map((r) => (r ? cellNumber(r) : null));
  if (nums.some((n, i) => raw[i] && !n)) return null;
  const v = nums.map((n) => n?.v ?? null),
    V = v.filter((x): x is number => x !== null),
    dp = Math.min(4, Math.max(...nums.map((n) => n?.dp ?? 0))),
    min = Math.min(...V),
    max = Math.max(...V),
    int = V.every(Number.isInteger);
  const tops = upTo(said),
    top = min >= 1 && max <= 10 && !unit ? [...tops.filter((n) => n >= max && n <= 10), max <= 5 ? 5 : 10].find((n) => n >= max)! : 0;
  if (top) return { v, dp, rung: { lo: 1, hi: top, steps: int && top <= 5, rated: true } };
  if (min >= 0 && max <= 10 && !unit && max > 1)
    return { v, dp, rung: { lo: 0, hi: max <= 5 && tops.includes(5) ? 5 : 10, steps: false, rated: true } };
  return {
    v,
    dp,
    ...(unit ? { unit } : {}),
    rung: { lo: min, hi: max, steps: false, rated: min >= 0 && max <= 100 && max > 20 && (unit === "%" || tops.includes(100)) },
  };
}

/* ---------------- the table ---------------- */

export type Thing = {
  name: string;
  x: number;
  y: number;
  rows: number[];
  /** Its two scores once something was done about it, as the file gives them. */ after?: [string, string];
};
export type Two = {
  pair: Pair;
  X: string;
  Y: string;
  x: Rung & { dp: number; unit?: string };
  y: Rung & { dp: number; unit?: string };
  things: Thing[];
  /** The heading things go by. */ of: string;
  /** How many answers each is the average of, where the file has them one by one. */ each: number;
  from: Record<string, string>;
  /** Things with a score missing. */ gone: string[];
  /** Scores as the file adds them up: "x" for likelihood times impact, "+" for the sum. */ op: "x" | "+" | "";
  /** The least score of those the file itself calls high. */ high: number;
  /** The scores are those before anything was done about it. */ before: boolean;
};

const AFTER = /\b(?:after|residual|target|mitigated|post|net|new|treated|with controls|expected)\b/i,
  NAMEY =
    /\b(?:risk|hazard|threat|feature|attribute|aspect|item|stakeholder|group|person|product|brand|line|task|job|idea|project|initiative|option|service|factor|issue|topic|name|description|title|event|what)\b/i,
  CODE = /^(?:[A-Za-z]{0,4}[-_. ]?\d{1,4}[a-z]?)$/;
/** Short headings in full: "Prob." anywhere, and "L" and "I" only where the write-up speaks of likelihood and impact. */
const inFull = new WeakMap<object, string>(),
  SHORT: readonly (readonly [RegExp, string])[] = [
    [/^prob$/i, "Probability"],
    [/^like$|^lhood$/i, "Likelihood"],
    [/^sev$/i, "Severity"],
    [/^imp$/i, "Impact"],
    [/^cons$|^conseq$/i, "Consequence"],
  ],
  LETTER: Record<string, string> = { L: "likelihood", P: "probability", I: "impact", S: "severity", C: "consequence" };
function spell(C: readonly Col[], said: string): void {
  const bare = (c: Col) => squash(c.name.replace(/[._]/g, " ").replace(/\([^)]*\)/g, " ")),
    one = C.filter((c) => /^[LPISC]$/.test(bare(c)) && new RegExp(`\\b${LETTER[bare(c)]}`, "i").test(said));
  for (const c of C) {
    const w = SHORT.find(([re]) => re.test(bare(c)))?.[1] ?? (one.length === 2 && one.includes(c) ? cap1(LETTER[bare(c)]!) : "");
    if (w) inFull.set(c, w);
    else inFull.delete(c);
  }
}
const cap1 = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const plainHead = (c: { name: string; say?: string }): string =>
  inFull.get(c) ?? squash((c.say && c.say.length > 1 ? c.say : c.name).replace(/[_?]/g, " "));
const heads = (c: Col): string[] => [plainHead(c), squash(c.name.replace(/[_?]/g, " "))];
const crossed = (names: readonly string[][]): { p: Pair; x: number; y: number } | null => {
  for (const p of PAIRS) {
    const pick = (re: RegExp, not = -1) => {
      const at = names.flatMap((n, i) => (i !== not && n.some((h) => re.test(squash(h.replace(AFTER, " ")))) ? [i] : []));
      return at.find((i) => !names[i]!.some((h) => AFTER.test(h))) ?? at[0] ?? -1;
    };
    const y = pick(p.y),
      x = pick(p.x, y);
    if (x >= 0 && y >= 0) return { p, x, y };
  }
  return null;
};
/** The column of names a reader would use: the words before the codes, and each only once. */
function called(t: Table, rows: readonly number[], not: readonly (Col | undefined)[]): Col | null {
  const good = t.cols.filter(
      (c) =>
        !c.made &&
        !not.includes(c) &&
        !c.num &&
        c.type !== "date" &&
        c.raw.length === t.n &&
        rows.every((i) => squash(c.raw[i] ?? "")) &&
        new Set(rows.map((i) => squash(c.raw[i]!).toLowerCase())).size === rows.length,
    ),
    len = (c: Col) => mean(rows.map((i) => squash(c.raw[i]!).length)),
    code = (c: Col) => rows.every((i) => CODE.test(squash(c.raw[i]!)));
  const words = good.filter((c) => !code(c) && len(c) <= 46),
    best = words.sort((a, b) => Number(NAMEY.test(b.name)) - Number(NAMEY.test(a.name)))[0];
  if (best) return best;
  const n = namer(t);
  return good.find((c) => c === n) ?? good[0] ?? null;
}
const MOST = 40;
function finishUp(
  q: {
    p: Pair;
    X: string;
    Y: string;
    of: string;
    each: number;
    from: Record<string, string>;
    cells: { name: string; x: string; y: string; rows: number[] }[];
    ux?: string;
    uy?: string;
    before: boolean;
    after?: (row: number) => [string, string] | null;
    scores?: (number | null)[];
    bands?: string[];
  },
  said: string,
): Two | null {
  const near = (head: string) => {
    const w = head
      .replace(/\(.*?\)/g, " ")
      .trim()
      .split(/\s+/)[0]!
      .toLowerCase();
    return [head, ...said.split(/(?<=[.!?\n])\s/).filter((s) => s.toLowerCase().includes(w) || /\bscor|\brated?\b|\bscale\b/i.test(s))].join(" ");
  };
  const a = valuesOf(
      q.cells.map((c) => c.x),
      near(q.X),
      q.ux,
    ),
    b = valuesOf(
      q.cells.map((c) => c.y),
      near(q.Y),
      q.uy,
    );
  if (!a || !b) return null;
  if (!q.p.free && (!a.rung.rated || !b.rung.rated)) return null;
  const things: Thing[] = [],
    gone: string[] = [];
  q.cells.forEach((c, i) => {
    const x = a.v[i],
      y = b.v[i];
    if (x === null || x === undefined || y === null || y === undefined) gone.push(c.name);
    else {
      const then = c.rows.length === 1 ? q.after?.(c.rows[0]!) : null;
      things.push({ name: c.name, x, y, rows: c.rows, ...(then ? { after: then } : {}) });
    }
  });
  if (
    things.length < 4 ||
    things.length > MOST ||
    new Set(things.map((t) => t.x)).size < 2 ||
    new Set(things.map((t) => t.y)).size < 2 ||
    new Set(things.map((t) => `${t.x} ${t.y}`)).size < 3
  )
    return null;
  const s = q.scores,
    hit = (f: (x: number, y: number) => number) =>
      !!s &&
      things.length > 2 &&
      q.cells.every((_, i) => {
        const x = a.v[i],
          y = b.v[i],
          z = s[i];
        return x == null || y == null || z == null || Math.abs(f(x, y) - z) < 0.06;
      }) &&
      s.filter((z) => z != null).length > things.length * 0.8,
    op = hit((x, y) => x * y)
      ? ("x" as const)
      : hit((x, y) => x + y)
        ? ("+" as const)
        : /\bmultipl\w+|\blikelihood (?:times|x|\u00d7) |\bprobability (?:times|x|\u00d7) |\btimes (?:its |the )?(?:impact|severity|consequence)/i.test(
              said,
            )
          ? ("x" as const)
          : "";
  const isHigh = (w: string) => /^(?:very high|high|extreme|critical|red|severe|major)$/i.test(squash(w));
  const apart = (f: (x: number, y: number) => number): number => {
    if (!q.bands) return 0;
    const V = q.bands
        .map((w, i) => ({ w, n: a.v[i] == null || b.v[i] == null ? null : f(a.v[i]!, b.v[i]!) }))
        .filter((z): z is { w: string; n: number } => !!z.w && z.n !== null),
      H = V.filter((z) => isHigh(z.w)).map((z) => z.n),
      L = V.filter((z) => !isHigh(z.w)).map((z) => z.n);
    return H.length && L.length && Math.min(...H) > Math.max(...L) ? Math.min(...H) : 0;
  };
  // The file's own word for its worst can show how a score is made where no column gives the score.
  const how = op || (q.p.id === "risk" && apart((x, y) => x * y) ? ("x" as const) : ""),
    high = how ? apart((x, y) => (how === "+" ? x + y : x * y)) : 0;
  return {
    pair: q.p,
    X: q.X,
    Y: q.Y,
    x: { ...a.rung, dp: a.dp, ...(a.unit ? { unit: a.unit } : {}) },
    y: { ...b.rung, dp: b.dp, ...(b.unit ? { unit: b.unit } : {}) },
    things,
    of: q.of,
    each: q.each,
    from: q.from,
    gone,
    op: how,
    high,
    before: q.before,
  };
}
const headWords = (s: string): string => {
  const t = squash(
    s
      .replace(/_/g, " ")
      .replace(/\s*\((?:1|0)\s?(?:-|to|\u2013)\s?\d+\)|\s*\(?out of \d+\)?|\s*\/\s?\d+|\b\d+\s?(?:-|to|\u2013)\s?\d+\b/gi, " ")
      .replace(/\b(?:score|rating)\b/gi, " ")
      .replace(/\s*\([A-Z]\)/g, " "),
  );
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : s;
};

export function find(t: Table, m?: Pick<Material, "text" | "wrote">): Two | null {
  const said = m?.wrote ?? m?.text ?? "",
    rows = kept(t);
  if (rows.length < 2) return null;
  spell(t.cols, said);
  return wide(t, rows, said) ?? long(t, rows, said) ?? across(t, rows, said);
}
/** A row for each thing, or a row for each person's answer about each thing. */
function wide(t: Table, rows: number[], said: string): Two | null {
  /* "4/5" is four out of five and no day in May, in a column of scores. */ const C = t.cols.filter(
      (c) => !c.made && (c.type !== "date" || rows.every((i) => /^\d{1,2}\s*\/\s*(?:5|10)$|^$/.test(squash(c.raw[i] ?? "")))),
    ),
    hit = crossed(C.map(heads));
  if (!hit) return null;
  const cx = C[hit.x]!,
    cy = C[hit.y]!,
    name = rows.length <= MOST + 6 ? called(t, rows, [cx, cy]) : null,
    before =
      [...heads(cx), ...heads(cy)].some((h) => /\b(?:before|inherent|gross|raw|initial|pre)\b/i.test(h)) ||
      C.some(
        (c) =>
          c !== cx &&
          c !== cy &&
          heads(c).some((h) => AFTER.test(h) && (hit.p.x.test(squash(h.replace(AFTER, " "))) || hit.p.y.test(squash(h.replace(AFTER, " "))))),
      );
  const base = {
      p: hit.p,
      X: headWords(plainHead(cx)),
      Y: headWords(plainHead(cy)),
      before,
      ...(cx.unit ? { ux: cx.unit } : {}),
      ...(cy.unit ? { uy: cy.unit } : {}),
    },
    cell = (c: Col, i: number) => squash(c.raw[i] ?? "");
  // The same two scores a second time, once something was done about each.
  const then = (re: RegExp) => {
      const L = C.filter((c) => c !== cx && c !== cy && heads(c).some((h) => AFTER.test(h) && re.test(squash(h.replace(AFTER, " ")))));
      return L.length === 1 ? L[0]! : null;
    },
    ax = then(hit.p.x),
    ay = then(hit.p.y),
    rowsOf =
      ax && ay && ax !== ay
        ? (i: number): [string, string] | null => {
            const a = cell(ax, i),
              b = cell(ay, i);
            return a && b ? [a, b] : null;
          }
        : () => null;
  if (name) {
    const sc = numbers(t).find(
        (c) => c !== cx && c !== cy && /\b(?:score|rating|risk|total|rpn|exposure|level|priority)\b/i.test(plainHead(c)) && !AFTER.test(plainHead(c)),
      ),
      band = C.find(
        (c) =>
          c !== name &&
          c !== cx &&
          c !== cy &&
          !c.num &&
          !!c.levels &&
          /\b(?:level|rating|band|rag|class|priority|risk|status|score)\b/i.test(plainHead(c)) &&
          c.levels.some((l) => /^(?:high|red|extreme|critical)$/i.test(l)),
      );
    return finishUp(
      {
        ...base,
        of: plainHead(name),
        each: 1,
        from: { name: name.name, x: cx.name, y: cy.name },
        after: rowsOf,
        cells: rows.map((i) => ({ name: cell(name, i), x: cell(cx, i), y: cell(cy, i), rows: [i] })),
        ...(sc ? { scores: rows.map((i) => (Number.isFinite(sc.num![i]!) ? sc.num![i]! : null)) } : {}),
        ...(band ? { bands: rows.map((i) => cell(band, i)) } : {}),
      },
      said,
    );
  }
  // One answer to a row: each thing is the average of what people gave it.
  const by = C.find(
    (c) =>
      c !== cx &&
      c !== cy &&
      c.type === "group" &&
      !c.num &&
      !!c.levels &&
      c.levels.length >= 4 &&
      c.levels.length <= MOST &&
      rows.length >= 3 * c.levels.length,
  );
  if (!by || !cx.num || !cy.num) return null;
  const sets = by.levels!.map((l, k) => ({
      l,
      at: rows.filter((i) => by.lv![i] === k && Number.isFinite(cx.num![i]!) && Number.isFinite(cy.num![i]!)),
    })),
    n = sets.map((s) => s.at.length);
  if (Math.min(...n) < 3 || Math.max(...n) > 3 * Math.min(...n)) return null;
  const dp = (c: Col) => Math.min(2, c.dp + 1),
    av = (c: Col, at: number[]) => mean(at.map((i) => c.num![i]!)).toFixed(dp(c));
  return finishUp(
    {
      ...base,
      of: plainHead(by),
      each: Math.round(mean(n)),
      from: { name: by.name, x: cx.name, y: cy.name },
      cells: sets.map((s) => ({ name: s.l, x: av(cx, s.at), y: av(cy, s.at), rows: s.at })),
    },
    said,
  );
}
/** Two rows for each thing: what was scored, and the score. */
function long(t: Table, rows: number[], said: string): Two | null {
  const C = t.cols.filter((c) => !c.made),
    kind = C.find((c) => !!c.levels && !c.num && c.levels.length >= 2 && c.levels.length <= 4 && !!crossed(c.levels.map((l) => [squash(l)]))),
    val = numbers(t).filter((c) => c !== kind);
  if (!kind || val.length !== 1) return null;
  const hit = crossed(kind.levels!.map((l) => [squash(l)]))!,
    v = val[0]!,
    name = C.find((c) => c !== kind && c !== v && !!c.levels && !c.num && c.levels.length >= 4 && c.levels.length <= MOST);
  if (!name) return null;
  const at = (k: number, w: number) => rows.filter((i) => name.lv![i] === k && kind.lv![i] === w),
    cells = name.levels!.map((l, k) => ({ l, x: at(k, hit.x), y: at(k, hit.y) }));
  if (cells.some((c) => c.x.length > 1 || c.y.length > 1 || (!c.x.length && !c.y.length))) return null;
  return finishUp(
    {
      p: hit.p,
      X: headWords(kind.levels![hit.x]!),
      Y: headWords(kind.levels![hit.y]!),
      before: false,
      of: plainHead(name),
      each: 1,
      from: { name: name.name, kind: kind.name, v: v.name },
      cells: cells.map((c) => ({ name: c.l, x: squash(v.raw[c.x[0] ?? -1] ?? ""), y: squash(v.raw[c.y[0] ?? -1] ?? ""), rows: [...c.x, ...c.y] })),
    },
    said,
  );
}
/** The things along the top, and a row for each scale. */
function across(t: Table, rows: number[], said: string): Two | null {
  if (rows.length < 2 || rows.length > 4) return null;
  const name = t.cols.find((c) => !c.made && !c.num) ?? null,
    things = numbers(t, 2).filter((c) => c !== name);
  if (!name || things.length < 5 || things.length > MOST) return null;
  const words = rows.map((i) => [squash(name.raw[i] ?? "")]),
    hit = crossed(words);
  if (!hit) return null;
  const cell = (c: Col, k: number) => squash(c.raw[rows[k]!] ?? "");
  return finishUp(
    {
      p: hit.p,
      X: headWords(words[hit.x]![0]!),
      Y: headWords(words[hit.y]![0]!),
      before: false,
      of: "",
      each: 1,
      from: { name: name.name },
      cells: things.map((c) => ({ name: plainHead(c), x: cell(c, hit.x), y: cell(c, hit.y), rows: [] })),
    },
    said,
  );
}

/* ---------------- where the field is divided ---------------- */

export type Cut = { how: "said" | "mean" | "median" | "mid"; x: number; y: number };
/** The middle of a scale, and past it where a thing of whole scores would lie on the line itself. */
const middle = (r: Rung, V: number[] = []) => {
    const m = (r.lo + r.hi) / 2;
    return V.length && V.every(Number.isInteger) && V.includes(m) ? m + 0.5 : m;
  },
  med = (v: number[]) => {
    const s = [...v].sort((a, b) => a - b),
      k = s.length >> 1;
    return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
  };
/** The write-up's own line if it gives one, its average or its middle if it says so, the middle of the scale, or else the average. */
export function cutOf(q: Two, text: string): Cut {
  const X = q.things.map((t) => t.x),
    Y = q.things.map((t) => t.y),
    S = text
      .split(/(?<=[.!?])\s|\n/)
      .filter((s) =>
        /\b(?:quadrants?|quarters?|corners?|split|divid\w+|cross(?:ed|es|ing|hairs?)?|lines?|cut(?:[- ]?off)?|threshold|counted as|count as|called|high means|matrix|grid)\b/i.test(
          s,
        ),
      ),
    T = S.join(" ");
  const both =
      /(?:split|divid\w+|cross\w*|lines?|cut(?:[- ]?off)?|threshold)\b[^.\d]{0,40}?\b(?:at|of|is|was)\s(\d+(?:\.\d+)?)(?:\s?%)?(?!\d|\s?(?:x|by)\s?\d)/i.exec(
        T,
      ),
    v = both ? Number(both[1]) : NaN,
    inside = (n: number, V: number[]) => n > Math.min(...V) && n < Math.max(...V);
  const least =
      /(\d+(?:\.\d+)?)\s(?:or (?:more|above|over|higher)|and (?:above|over))\b[^.]{0,60}\b(?:as|is|was|are|were|called)\s(?:high|important|likely|serious)|\b(?:high|important|likely|serious)\b[^.]{0,30}\b(?:means|meant|is|was)\s(\d+(?:\.\d+)?)\s(?:or (?:more|above|over|higher)|and (?:above|over))/i.exec(
        text,
      ),
    at = least ? Number(least[1] ?? least[2]) - 0.5 * 10 ** -Math.max(q.x.dp, q.y.dp) : NaN;
  if (Number.isFinite(at) && inside(at, X) && inside(at, Y) && at <= Math.min(q.x.hi, q.y.hi)) return { how: "said", x: at, y: at };
  if (Number.isFinite(v) && inside(v, X) && inside(v, Y) && q.x.rated && q.y.rated) return { how: "said", x: v, y: v };
  if (/\bmedians?\b/i.test(T)) return { how: "median", x: med(X), y: med(Y) };
  if (/\b(?:averages?|means?)\b/i.test(T.replace(/\bmeans? (?:that|the)\b/gi, " "))) return { how: "mean", x: mean(X), y: mean(Y) };
  if (
    q.x.rated &&
    q.y.rated &&
    q.x.hi <= 10 &&
    q.y.hi <= 10 &&
    inside(middle(q.x, X), X) &&
    inside(middle(q.y, Y), Y) &&
    (q.x.steps || X.some((x) => x < middle(q.x, X)))
  )
    return { how: "mid", x: middle(q.x, X), y: middle(q.y, Y) };
  return q.x.steps && q.y.steps ? { how: "mid", x: middle(q.x, X), y: middle(q.y, Y) } : { how: "mean", x: mean(X), y: mean(Y) };
}
/** "Scores of 12 or more went to the board": the least score that is over the line, where the file or the write-up says how the score is made. */
export function lineOf(q: Two, text: string): number {
  if (q.pair.id !== "risk" || !q.x.steps || !q.y.steps) return 0;
  const op = q.op || "x",
    of = (t: Thing) => (op === "+" ? t.x + t.y : t.x * t.y),
    top = op === "+" ? q.x.hi + q.y.hi : q.x.hi * q.y.hi,
    S = q.things.map(of),
    ok = (n: number) => n > 2 && n < top && S.some((s) => s >= n) && S.some((s) => s < n);
  for (const s of text.split(/(?<=[.!?])\s|\n/)) {
    if (!/\bscor|\bmultipl|\brat(?:ed|ing)\b|\brisks?\b/i.test(s)) continue;
    const m =
        /\b(\d{1,2})\s?(?:or (?:more|above|over|higher)|and (?:above|over|up)|\+)/i.exec(s) ?? /\b(?:at least|minimum of|from)\s(\d{1,2})\b/i.exec(s),
      o = /\b(?:over|above|more than|higher than)\s(\d{1,2})\b/i.exec(s),
      n = m ? Number(m[1]) : o ? Number(o[1]) + 1 : 0;
    if (n > Math.max(q.x.hi, q.y.hi) && ok(n)) return n;
  }
  return ok(q.high) ? q.high : 0;
}
