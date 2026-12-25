import { asCopied } from "./facing";
import { afterwards } from "./afterwards";
import { timesFit } from "./beside";
import { count as countOf } from "./claims";
import { measured } from "./measure";
import { book, squash } from "./num";
import type { Paper } from "./paper";
import type { Copied } from "./plan";
import {
  clausesOf,
  dirs,
  fieldOf,
  HELD,
  masked,
  mean,
  PT,
  ROW,
  same,
  sortOf as fieldSort,
  SPAN,
  spanWord,
  wayOf,
  type Clause,
  type Dir,
  type Ent,
  type Field,
  type Masked,
} from "./said";
import { wordsOf, type Word } from "./alike";
import { cellNumbers, written, type Written } from "./written";

/**
 * A sentence held against the copied rows: who had the most, who beat whom, what rose, how many did, which side of
 * the limit, how many times as much, whose number that is, which came first. Most sentences can be read in more ways
 * than one ("Mill Road was busiest in January": of the branches, or of its own months), so one is denied only when
 * every fair reading of it fails. What can't be read is left alone.
 */
export type On = {
  /** The row and the place a note stands by. */ i?: number;
  j?: number;
  /** Names of other things measured in the same material. A sentence about those isn't about this graph. */ others?: string[];
};
/** The names of the other things measured in the same material: the headings and first cells of every table that aren't on this graph. */
export function othersOf(p: Copied, paper: Pick<Paper, "grids" | "long">): string[] {
  const mine = new Set([p.measure, ...p.rows.map((r) => r.name), ...p.across.map((a) => a.name)].map((n) => squash(n).toLowerCase())),
    out = new Set<string>();
  for (const g of [...paper.grids, ...paper.long]) {
    const first = g.cells.findIndex((r) => r.filter((c) => cellNumbers(c, g.comma).length).length > 1);
    for (const [i, r] of g.cells.entries())
      for (const [j, c] of r.entries())
        if ((i < Math.max(1, first) || j === 0) && c.length > 1 && c.length < 40 && /[A-Za-z]{3}/.test(c) && !mine.has(squash(c).toLowerCase()))
          out.add(squash(c));
    if (out.size > 400) break;
  }
  return [...out];
}
/** Why the rows deny it, in plain words, or null. */
export function denied(p0: Copied, text: string, on: On = {}): string | null {
  const p = on.i === undefined ? asCopied(p0) : p0;
  const s = squash(text ?? "").replace(/[\u2018\u2019]/g, "'"),
    f = s.length < 3 || /\?/.test(s) ? null : fieldOf(p, on.others);
  if (!f) return null;
  if (f.shape === "dates") return outOfOrder(f, masked(f, s));
  const m = masked(f, s),
    all = clausesOf(m),
    later = [...new Set(m.ents.filter((e) => e.of === "row").flatMap((e) => e.ks))],
    one = f.rows.length === 1 ? [0] : later.length && m.ents.filter((e) => e.of === "row").length === 1 ? later : [];
  let who = on.i !== undefined ? [on.i] : one,
    away = false,
    soft = false,
    met = f.rows.length === 1 || on.i !== undefined;
  const before: Asked[] = [];
  for (const [k, c] of all.entries()) {
    if (c.why || (might(c.s) && !(c.rows.length && /\bwould\b/i.test(c.s) && !might(c.s.replace(/\bwould\b/gi, " "))))) continue;
    const kin = ofEach(f, c, m),
      own = c.rows.length > 0 || (!!kin && kin.S.length < f.rows.length),
      rows = c.rows.length
        ? c.rows
        : kin && kin.S.length < f.rows.length
          ? kin.S
          : /^\s*,?\s*(?:and|but|while|whereas)?\s*(?:they|both|it|the others?|the rest)\b/i.test(c.s) || k > 0 || on.i !== undefined || one.length
            ? who
            : [];
    if (own) {
      who = rows;
      met = true;
      soft = false;
    }
    // "Costs rose while visits fell", with the costs not on this graph: nothing here can deny it.
    const d = dirs(f, c.s),
      first = Math.min(c.s.length, ...[d.find((x) => x.verb)?.at, d[0]?.at, c.s.search(CLAIM)].filter((x): x is number => x !== undefined && x >= 0)),
      ahead = c.s.slice(0, first).replace(/^\s*,?\s*(?:and|but|while|whereas|as|then|although|though)\b/i, " "),
      nouns = (t: string) => wordsOf(t.replace(new RegExp(`[${ROW}${PT}]+`, "g"), " ")).filter((w) => !w.small && w.n === undefined),
      lead = nouns(
        ahead.replace(new RegExp(`(${PT}+\\s?(?:%|°[CF]?)?\\s+)([a-z]+)`, "gi"), (t, a: string, b: string) =>
          meets(wordsOf(f.p.acrossName ?? ""), b) ? a : t,
        ),
      ),
      near = c.ents.find((e) => e.of === "row" && e.end <= first),
      about1 = near
        ? nouns(
            `${/\b(?:of|at|for|in|on|from)\s+(?:the\s+)?$/i.test(c.s.slice(0, near.at)) ? c.s.slice(0, near.at) : ""} ${/^'s?\s/.test(c.s.slice(near.end)) ? c.s.slice(near.end, first) : ""}`,
          )
        : lead;
    const mine =
        about1.some((w) => f.subj.some((x) => same(x, w))) ||
        f.stems.some((o) => new RegExp(`\\b${o}`, "i").test(m.raw.slice(c.at, c.at + c.s.length))),
      theirs =
        about1.some((w) => f.others.some((x) => same(x, w))) ||
        ofAnother(f, c.s + (/^\s*,?\s*(?:(?:about|at|by|with|only|just|nearly|over)\s+)?[£$€]?\d/.test(all[k + 1]?.s ?? "") ? all[k + 1]!.s : ""));
    away = mine ? false : theirs ? true : own && !away ? false : away;
    if (away && !(own && !theirs)) continue;
    // "It was the fastest": on a graph of several, nobody has said what it is.
    if (
      !met &&
      !own &&
      f.rows.length > 1 &&
      /^\s*,?\s*(?:(?:and|but|while|whereas|as|then|although|though|by|in|at|on|after|before)\s+(?:[^\s]+\s+){0,4}?)?(?:it|they|this|that|these|those|he|she|we|i|you)\b/i.test(
        c.s,
      ) &&
      !/\bthose (?:with|in|on|who|from|without|aged)\b/i.test(c.s)
    )
      continue;
    const q: Asked = {
        f,
        m,
        c,
        k,
        on,
        rows,
        own,
        met: met && !soft,
        lone: lead.length > 0 && !mine && !c.ents.some((e) => e.end <= first),
        pts: c.pts,
        d,
      },
      why =
        (kin && eachWay(q, kin)) ??
        belongs(q) ??
        nearer(q) ??
        even(q) ??
        apart(q) ??
        unlike(q, before) ??
        ends(q) ??
        standing(q) ??
        ofShare(q) ??
        stepBy(q) ??
        throughout(q) ??
        than(q) ??
        sooner(q) ??
        howMany(q) ??
        nobody(q) ??
        sideOf(q) ??
        times(q) ??
        passed(q) ??
        peak(q) ??
        treated(q) ??
        moved(q) ??
        bare(q) ??
        level(q);
    if (why) return why;
    before.push(q);
    if (own && !near && d.length) soft = true;
  }
  return f.shape === "cloud" ? (tops(f, m) ?? together(f, m)) : (twoEnds(f, m) ?? stepwise(f, m));
}
/** What someone thought, or what might be, claims nothing about the numbers. */
const MIGHT =
  /\b(?:would|should|might|expected|predicted|hoped|thought|supposed to|meant to|whether|how (?:well|much|many|far|often|long|bad)|to (?:find out|see|check|test|compare|measure|learn))\b/i;
/** "Less than expected" is a claim about the line that was expected. */
const might = (s: string): boolean => MIGHT.test(s.replace(/\b(?:than|as|above|below|over|under)\s+(?:(?:we|i|they)\s+)?expected\b/gi, " "));
const CLAIM = /\b(?:[a-z]{2,}est|most|least|best|worst|twice|times|half|halv(?:ed|es)|doubl(?:ed|es)|trebled|tripled|than|as)\b|\d/i;
/** Its numbers are in another unit than the graph's, and none of them is on it: "mean size falls from 65.4 mm" on a graph of roundness. */
function ofAnother(f: Field, s: string): boolean {
  const l = written(s).filter(
    (w) =>
      /\d/.test(w.text) &&
      w.unit &&
      !/^(?:s|ms|min|mins|minutes?|hours?|h|days?|weeks?|months?|years?|%)$/i.test(w.unit) &&
      !(f.p.acrossUnit && sameUnit(w.unit, f.p.acrossUnit)),
  );
  return (
    l.length > 0 && l.every((w) => !sameUnit(w.unit, f.unit) && !f.p.rows.some((r) => r.cells.some((x) => x && close(Math.abs(x.v), Math.abs(w.v)))))
  );
}
type Asked = {
  f: Field;
  m: Masked;
  c: Clause;
  k: number;
  on: On;
  /** The rows it is about: its own, or those the words before it were about. */ rows: number[];
  own: boolean;
  /** They were named by now, and not only further on. */ met: boolean;
  /** What it speaks of isn't on the graph under any name we know. */ lone: boolean;
  pts: number[];
  d: Dir[];
};

/* ---------------- small things ---------------- */

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
/** Whether one of a list is at an end of it: the top for 1, the foot for -1, either for 0. Ties count. */
const isEnd = (l: (number | null | undefined)[], i: number, way: 1 | -1 | 0): boolean | null => {
  const v = l[i];
  if (v === null || v === undefined) return null;
  const rest = l.filter((x, k): x is number => x !== null && x !== undefined && k !== i);
  if (!rest.length) return null;
  const top = rest.every((x) => v >= x || close(v, x)),
    low = rest.every((x) => v <= x || close(v, x));
  return way > 0 ? top : way < 0 ? low : top || low;
};
/** The same for a few of them together: none of the others goes past any of these. */
const areEnds = (l: (number | null | undefined)[], S: number[], way: 1 | -1 | 0): boolean | null => {
  if (S.length === 1) return isEnd(l, S[0]!, way);
  const mine = S.map((i) => l[i]).filter((x): x is number => x !== null && x !== undefined),
    rest = l.filter((x, k): x is number => x !== null && x !== undefined && !S.includes(k));
  if (!mine.length || !rest.length) return null;
  const top = Math.min(...mine) >= Math.max(...rest),
    low = Math.max(...mine) <= Math.min(...rest);
  return way > 0 ? top : way < 0 ? low : top || low;
};
const change = (f: Field, i: number, from = 0, to = f.V[i]!.length - 1): number | null => {
  const a = f.V[i]![from],
    b = f.V[i]![to];
  return a === null || b === null || a === undefined || b === undefined ? null : b - a;
};
const col = (f: Field, j: number) => f.V.map((r) => r[j] ?? null),
  wide = (f: Field) => f.V[0]!.length,
  every = (f: Field) => f.rows.map((_, i) => i);
const list = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : (l[0] ?? "")),
  named = (f: Field, S: number[]) => list(S.map((i) => f.rows[i]!)),
  isnt = (S: number[]) => (S.length > 1 ? "aren't" : "isn't");
/** One true reading is enough. No reading at all says nothing. */
const none = (l: (boolean | null)[]): boolean => {
  const v = l.filter((x): x is boolean => x !== null);
  return v.length > 0 && !v.some(Boolean);
};
const NOT =
  /\b(?:not|never|hardly|barely|without|neither|nor|no longer|failed|fails|cannot|rather than|instead of|no (?:sign|clear|evidence|real|difference|change|more|less|better|worse|[a-z]+er)|nearly|almost|about as|as [a-z]+ as|the same|similar|equal(?:ly)?)\b|n't\b/i;
/** A "not" or a "nearly" before the word, in its own part of the sentence. */
const negated = (c: Clause, at: number): boolean => NOT.test(c.s.slice(0, at));
const SOME =
    "zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|\\d{1,3}",
  NUMS = SOME.split("|").slice(0, -1);
const num = (w?: string): number | undefined => {
  if (w === undefined) return undefined;
  const n = NUMS.indexOf(w.toLowerCase());
  return n >= 0 ? n : (countOf(w) ?? undefined);
};
/** The row named nearest to a word: before it in its own part, after it, or whoever the sentence was about. */
function about(q: Asked, a: number, b = a): number[] {
  const l = q.c.ents.filter((e) => e.of === "row"),
    next = q.m.ents.find((e) => e.of === "row" && e.at >= q.c.at + b);
  if (next && /^\s*[,(]\s*$/.test(q.m.s.slice(q.c.at + b, next.at))) return next.ks;
  return l.filter((e) => e.end <= a).at(-1)?.ks ?? l.find((e) => e.at >= b)?.ks ?? q.rows;
}
/** The first word of meaning after a place in a sentence, when it follows without a break. */
const nounAt = (s: string, at: number): string | undefined => {
  const x = /^\s+(?:(?:of|the|its|their|any)\s+)?([a-z][a-z-]+)/i.exec(s.slice(at));
  return x &&
    !/^(?:in|on|at|by|to|for|from|with|and|or|of|than|after|before|when|while|over|under|during|across|between|as|but|if|is|was|were|are|did|had|has|on)$/i.test(
      x[1]!,
    )
    ? x[1]!
    : undefined;
};
const meets = (l: { w: string }[], word: string) => wordsOf(word).some((w) => !w.small && l.some((k) => same(k, w)));
const CHANGED =
    /^(?:rises?|falls?|drops?|jumps?|gains?|increases?|decreases?|loss(?:es)?|improvements?|changes?|differences?|gaps?|slowdowns?|climbs?|cuts?|savings?|swings?|shifts?|moves?|effects?)$/i,
  AFFECT =
    /\b(?:hurt|harmed|damaged|stunted|stunts|held back|set back|hampered|affected|changed|helped|benefit(?:ed|ted)|improved|worsened|mattered|moved|suffered|saved|gained|lost|varied|differed|responded|suffer|help(?:s)?|hurts|improves|changes|made (?:the )?(?:most|more|biggest) difference|slowed)\b/i;

/* ---------------- each kind of claim ---------------- */

/** A place whose own name begins like this says when or where, and isn't a thing the word before it describes. */
const LEADS = /^\s*(?:before|after|at|in|on|by|during|straight|over|under)\b/i;
const EST = /\b([a-z]{2,}est|most|least|best|worst|top|favourite)\b/gi,
  PLAIN =
    /^(?:interest|forest|harvest|honest|modest|request|contest|west|guest|quest|chest|invest|protest|suggest|rest|test|tempest|midwest|manifest|arrest|digest|budapest|behest|nest|vest|crest|priest)$/i;
/** "5 means no visible change", "10 is no pain", "1 is badly worn": a scale whose top is none of the thing, on which whoever wore most stands lowest. */
const wearsDown = (measure: string): boolean => {
  const l = [
      ...measure.matchAll(
        /(?<![\d.])(\d{1,3})\s*(?:means|is|was|=|being|for|\()?\s*(?:(?:the|a|an|as|very)\s+)?(no|none|not|zero|un[a-z]+ed|undamaged|perfect|as new|like new|sever\w*|worst|bad(?:ly)?|unbearable|ruined|destroyed|heav(?:y|ily)|complete\w*|total\w*|extreme\w*|broken|gone)\b/gi,
      ),
    ].map((m) => ({ n: Number(m[1]), none: /^(?:no|not|zero|un[a-z]+ed|undamaged|perfect|as|like)/i.test(m[2]!) && !/^unbear/i.test(m[2]!) })),
    high = /\bhigher (?:is|means) (?:less|fewer|no)\b/i.test(measure),
    a = l.find((x) => x.none),
    b = l.find((x) => !x.none),
    tops = [...measure.matchAll(/(?<![\d.])\d{1,3}(?![\d.])/g)].map((m) => Number(m[0]));
  return high || (a ? a.n > (b?.n ?? Math.min(...tops.filter((n) => n !== a.n), 1)) : !!b && b.n <= 1 && tops.some((n) => n > b.n));
};
const WORE =
  /\b(?:fad(?:ed|es|ing)|w(?:ore|ears|orn)(?: (?:away|down|out))?|hurts?|ached?|stain(?:ed|s)|rust(?:ed|s)|corroded|suffer(?:ed|s)|chang(?:ed|es)|leak(?:ed|s)|crack(?:ed|s)|swell(?:ed|s)|swelled|damaged|scratched|browned|bruised|rotted|shrank|shrunk|cracked|peeled|yellowed|itched|struggled|worsened|deteriorated|wilted|warped|burn(?:ed|t)|lost (?:colour|color|shape|shine|strength))\s+(?:the\s+)?$/i;
/** "The venue cost the most", "Cress came up quickest on the windowsill", "warmest in March". */
function ends(q: Asked): string | null {
  const { f, c, on } = q,
    s = c.s;
  for (const e of s.matchAll(EST)) {
    const word = e[1]!.toLowerCase(),
      at = e.index,
      end = at + e[0].length,
      before = s.slice(0, at),
      after = s.slice(end);
    if (
      PLAIN.test(word) ||
      negated(c, at) ||
      /\b(?:second|third|fourth|next|joint|equal|among|one of|two|three|four|five|at|very|last|not|of|within|near|from)\s+(?:the\s+)?$/i.test(
        before,
      ) ||
      /\b(?:together|combined|in all|in total)\b/i.test(s) ||
      /^\s+(?:[a-z]+\s+){0,2}(?:for (?:its|their) |per |relative to )/i.test(after)
    )
      continue;
    // "Most people", "the lowest dose", "the strongest upright bar": how many, or which one is meant.
    if (
      (word === "most" && !/\bthe\s+$/i.test(before) && /^\s+(?:of\s|people\b|pupils\b|students\b|days\b)/i.test(after)) ||
      (f.rows.length > 1 && new RegExp(`^\\s+${ROW}`).test(after)) ||
      (f.shape !== "cloud" && new RegExp(`^\\s+${PT}`).test(after) && !LEADS.test(q.m.raw.slice(c.at + end))) ||
      (word === "most" && /^\s+(?:have|had|were|are|did|do|said|say|chose|agreed|find|found|got)\b/i.test(after)) ||
      /^\s+(?:\d|one\b|two\b|three\b|few\b|handful\b|half\b|quarter\b|third\b)/i.test(after) ||
      (!/^(?:most|least|fewest|highest|lowest)$/.test(word) &&
        /\bthe\s+$/i.test(before) &&
        /^\s+[a-z]{3,}[^s\W]s\b/i.test(after) &&
        !meets(f.known, nounAt(s, end) ?? "") &&
        q.d.some((x) => x.at >= end)) ||
      /\b(?:gap|difference|margin|lead)\b[^.;\u2460]*$/i.test(q.m.s.slice(0, c.at + at).replace(/\d\.\d/g, "000")) ||
      new RegExp(`^\\s+(?:[a-z${ROW}${PT}]+\\s+){1,5}(?:was|is|came from|came at|came in)\\s+(?:the\\s+)?[A-Z]`).test(after) ||
      (word === "top" && !/^\s+(?:reason|choice|answer|spot|score|of)\b/i.test(after))
    )
      continue;
    let way = wayOf(f, word),
      noun = nounAt(s, end),
      stop = end;
    if (/^(?:most|least)$/.test(word) && noun) {
      const k = word === "most" ? 1 : -1;
      if (/^(?:popular|common|frequent|likely|often)$/i.test(noun)) {
        way = k;
        noun = undefined;
      } else if (/^(?:expensive|costly)$/i.test(noun)) {
        if (f.sort !== "cost") continue;
        way = k;
        noun = undefined;
      } else if (/(?:ed|ing|ful|ous|ive|able|ible|al|ant|ent|ular|ly)$/i.test(noun) && !meets(f.known, noun)) continue;
      stop = end;
    }
    // "Signs and parking were done worst", where one of the columns is how well each thing was done: they stand at the foot of that one, and no other thing between them.
    const how =
      /^(?:worst|best)$/.test(word) && /\b(?:done|delivered|performed|handled|looked after)\s+(?:the\s+)?$/i.test(before)
        ? f.pts.findIndex((n) => /\bperform|\bsatisf|\bdelivered|\bdone\b|\bquality\b/i.test(n))
        : -1;
    if (how >= 0 && wide(f) > 1) {
      const told = c.rows.length ? c.rows : about(q, at, end),
        /* "Signs" is short for "Clear signs and directions": of two that the sentence is about, the answer names both. */ both = f.p.strong
          .map((n) => f.rows.indexOf(n))
          .filter((i) => i >= 0),
        l = /\bwere\b/i.test(before) && both.length > told.length && told.every((i) => both.includes(i)) ? both : told;
      if (l.length && l.length < f.rows.length && areEnds(col(f, how), l, word === "best" ? 1 : -1) === false)
        return `${named(f, l)} ${isnt(l)} what was done ${word}`;
      continue;
    }
    // "Fell fastest": how far it fell, whatever was measured.
    const rush =
      way === null && f.shape !== "cloud" && /^(?:fastest|quickest|steepest|slowest)$/.test(word) && q.d.some((x) => x.verb && x.end <= at);
    if (way === null && f.shape !== "cloud" && !rush) continue;
    if (/^\s*,?\s*(?:and\s+|but\s+)?(?:it|they|this|that|he|she)\b/i.test(s) && c.rows.length && !c.ents.some((e) => e.of === "row" && e.end <= at))
      continue;
    if (
      f.shape === "lines" &&
      !q.pts.length &&
      !/\bthe\s+$/i.test(before) &&
      !/^\s+(?:at|for|in|on)\s+(?:every|each|all)\b/i.test(after) &&
      /^\s+(?:in|at|on|during|by|after|before|around|near)\s+(?:the\s+)?[a-z]/i.test(after)
    )
      continue;
    const down = /^(?:most|least|worst|fastest|quickest)$/.test(word) && WORE.test(before) && wearsDown(f.p.measure),
      to: 1 | -1 | 0 = down ? (word === "least" ? 1 : -1) : (way ?? 0),
      S = about(q, at, stop),
      some = S.length > 0 && S.length < f.rows.length,
      turn = noun !== undefined && CHANGED.test(noun),
      dir =
        q.d.filter((d) => d.verb).at(-1)?.way ??
        (noun && /^(?:gain|improvement)/i.test(noun)
          ? f.good
          : noun && /^(?:rise|increase|jump|climb)/i.test(noun)
            ? 1
            : noun && /^(?:fall|drop|decrease|loss|cut|slowdown|saving)/i.test(noun)
              ? /^slowdown/i.test(noun)
                ? f.sort === "time"
                  ? 1
                  : -1
                : -1
              : 0),
      most = /^(?:most|biggest|largest|greatest|furthest|farthest|fastest|quickest|steepest|best|top|highest)$/.test(word)
        ? 1
        : /^(?:least|fewest|smallest|lowest|slowest)$/.test(word)
          ? -1
          : 0;
    // "Signs and parking mattered most", where one of the columns is how much each thing matters: they stand at the top of that one, however far apart its two numbers are.
    const weight =
      /^(?:most|least)$/.test(word) && /\b(?:matter(?:ed|s)?|counted|counts)\s+(?:the\s+)?$/i.test(before)
        ? f.pts.findIndex((n) => /\bimportan|\bmatter|\bpriority\b|\bvalued\b/i.test(n))
        : -1;
    if (weight >= 0 && wide(f) > 1) {
      const l = c.rows.length > S.length ? c.rows : S;
      if (l.length && l.length < f.rows.length && areEnds(col(f, weight), l, word === "most" ? 1 : -1) === false)
        return `${named(f, l)} ${isnt(l)} what mattered ${word}`;
      continue;
    }
    const says: (boolean | null)[] = [],
      pull =
        rush ||
        turn ||
        (most !== 0 && /^(?:most|least|fewest|furthest|farthest|fastest|quickest|steepest)$/.test(word) && (dir !== 0 || AFFECT.test(s)));
    // "The highest click rate" is the share, and "reached the most people" is the whole.
    if (f.shape === "shares" && f.P && some) {
      const rate =
          /^\s+(?:[a-z-]+\s+){0,3}?(?:rate|share|proportion|percentage|chance)s?\b/i.test(after) || /^(?:likely|often)$/i.test(nounAt(s, end) ?? ""),
        whole = meets(wordsOf(f.p.across[1]?.name ?? ""), /([a-z]+)\s+(?:the\s+)?$/i.exec(before)?.[1] ?? ""),
        v = rate ? col(f, 0) : whole ? f.P.map((r) => r[1] ?? null) : null;
      if (v) {
        if (areEnds(v, S, to) === false) return `${named(f, S)} ${isnt(S)} the one with the ${word}`;
        continue;
      }
    }
    // "Fastest at every size": at each of them.
    if (
      some &&
      f.shape === "lines" &&
      S.length === 1 &&
      !turn &&
      !pull &&
      !c.pts.length &&
      /^\s+(?:throughout\b|(?:all|the whole|the entire)\s+(?:day|week|month|term|season|year|spring|summer|autumn|winter|time|way)\b)/i.test(after)
    ) {
      const bad = f.pts.findIndex((_, j) => isEnd(col(f, j), S[0]!, to) === false);
      if (bad >= 0) return `${named(f, S)} isn't the ${word} at ${f.pts[bad]}`;
      continue;
    }
    if (
      some &&
      f.shape === "lines" &&
      S.length === 1 &&
      !turn &&
      /\b(?:at|for|in|on)\s+(?:every|each|all)\s+(?:single\s+|the\s+)?([a-z]+)/i.test(after) &&
      timeWord(f, /\b(?:every|each|all)\s+(?:single\s+|the\s+)?([a-z]+)/i.exec(after)![1]!)
    ) {
      const bad = f.pts.findIndex((_, j) => isEnd(col(f, j), S[0]!, to) === false);
      if (bad >= 0) return `${named(f, S)} isn't the ${word} at ${f.pts[bad]}`;
      continue;
    }
    // "Lost most members between 2023 and 2024": more than over any stretch as long.
    const two = pull && f.shape === "lines" && (f.rows.length === 1 || S.length === 1) ? c.ents.filter((x) => x.of === "pt" && x.at >= end) : [];
    if (
      two.length === 2 &&
      two.every((x) => x.ks.length === 1) &&
      two[1]!.ks[0]! > two[0]!.ks[0]! &&
      /\b(?:between|from)\s+(?:the\s+)?$/i.test(s.slice(0, two[0]!.at))
    ) {
      const r = f.V[S[0] ?? 0]!,
        a = two[0]!.ks[0]!,
        k = two[1]!.ks[0]! - a,
        D = r.map((v, j) => {
          const w = r[j + k];
          return v === null || w === null || w === undefined ? null : dir ? (w - v) * dir : Math.abs(w - v);
        });
      if (isEnd(D, a, most as 1 | -1 | 0) === false) return `it changed ${word} somewhere else`;
      continue;
    }
    // "The third layer made the biggest difference": what that one step added. "Three layers" may also be how far from none.
    if (turn && most && f.shape === "dots" && f.steps && f.rows.length > 2 && S.length === 1) {
      const v = col(f, 0),
        own1 = c.ents.filter((x) => x.of === "row" && x.end <= at).at(-1) ?? c.ents.find((x) => x.of === "row" && x.at >= stop),
        nth = !!own1 && /^(?:first|second|third|fourth|fifth|sixth|seventh|last|final|next)\b/i.test(q.m.raw.slice(c.at + own1.at)),
        gap = (a: number | null | undefined, b: number | null | undefined) =>
          a === null || a === undefined || b === null || b === undefined ? null : dir ? (b - a) * dir : Math.abs(b - a);
      says.push(
        isEnd(
          v.map((x, i) => (i ? gap(v[i - 1], x) : null)),
          S[0]!,
          most as 1 | -1,
        ),
        ...(nth
          ? []
          : [
              isEnd(
                v.map((x, i) => (i ? gap(v[0], x) : null)),
                S[0]!,
                most as 1 | -1,
              ),
            ]),
      );
      if (none(says)) return `${named(f, S)} isn't the step with the ${word} ${noun}`;
      continue;
    }
    // How far each went, where that is what the words are about.
    if (pull && (wide(f) > 1 || f.signed || ((turn || dir !== 0) && f.V.flat().some((v) => v !== null && v < 0)))) {
      if (!S.length) continue;
      const both = f.shape === "pairs" && !LATER.test(f.pts[1]!),
        D = f.V.map((r, i) => {
          const d = wide(f) > 1 ? change(f, i) : (r[0] ?? null);
          return d === null ? null : dir && !both ? d * dir : Math.abs(d);
        });
      if (some)
        says.push(
          areEnds(D, S, most as 1 | -1 | 0),
          ...(noun && !turn && meets(f.known, noun) && wide(f) > 1 ? [areEnds(f.V.map(mean), S, to)] : []),
        );
      if (none(says)) return `${named(f, S)} ${isnt(S)} the one that changed ${word}`;
      continue;
    }
    if (turn && !f.sense) continue;
    // "The longest cold run": held against the cold ones, when the names say which those are.
    const few = some && !turn && f.shape !== "cloud" ? among(f, after) : undefined;
    if (few !== undefined) {
      if (few && some) {
        const l = new Set([...few, ...S]),
          cut = (v: (number | null)[]) => v.map((x, i) => (l.has(i) ? x : null)),
          cols = from(q, at).length ? from(q, at) : f.V[0]!.map((_, j) => j);
        for (const j of cols) says.push(areEnds(cut(col(f, j)), S, to));
        if (wide(f) > 1) says.push(areEnds(cut(f.V.map(mean)), S, to));
        if (none(says)) return `${named(f, S)} ${isnt(S)} the one with the ${word} of those`;
      }
      continue;
    }
    if (noun && !turn && (!meets(f.known, noun) || (f.shape === "shares" && meets(wordsOf(f.p.across[1]?.name ?? ""), noun)))) {
      if (f.shape === "shares" && f.P) {
        if (some && (meets(f.known, noun) || !/^(?:people|pupils|students|users|visitors|customers|patients)$/i.test(noun)))
          says.push(
            ...(ofPart(f, noun)
              ? []
              : [
                  areEnds(
                    f.P.map((r) => r[1] ?? null),
                    S,
                    to,
                  ),
                ]),
            areEnds(
              f.P.map((r) => r[0] ?? null),
              S,
              to,
            ),
            areEnds(col(f, 0), S, to),
          );
        if (none(says)) return `${named(f, S)} ${isnt(S)} ${word}`;
        continue;
      }
      if (meets(f.others, noun) || /^(?:best|worst|top)$/.test(word)) continue;
    }
    if (f.shape === "cloud") {
      const next = c.ents.find((x) => x.of === "pt" && x.at >= end && x.at - end < 8)?.ks,
        cols = next ?? (noun && [0, 1].some((j) => meets(wordsOf(f.pts[j]!), noun)) ? [0, 1].filter((j) => meets(wordsOf(f.pts[j]!), noun)) : [0, 1]);
      if (some)
        for (const j of cols) {
          const w = wayOf({ ...f, sort: sideOf1(f, j) }, word);
          says.push(w === null ? null : areEnds(col(f, j), S, w));
        }
      if (none(says)) return `${named(f, S)} ${isnt(S)} ${word}`;
      continue;
    }
    if (some) {
      if (down) {
        const cols = from(q, at);
        for (const j of cols.length ? cols : f.V[0]!.map((_, k) => k)) says.push(areEnds(col(f, j), S, to));
        if (none(says)) return `${named(f, S)} ${isnt(S)} the one that did so ${word}`;
        continue;
      }
      const P = from(q, at),
        cols = P.length ? P : f.V[0]!.map((_, j) => j);
      if (f.shape === "shares" && f.P)
        says.push(
          areEnds(
            f.P.map((r) => r[0] ?? null),
            S,
            to,
          ),
          ...(noun && !ofPart(f, noun)
            ? [
                areEnds(
                  f.P.map((r) => r[1] ?? null),
                  S,
                  to,
                ),
              ]
            : []),
        );
      for (const j of cols) says.push(areEnds(col(f, j), S, to));
      if (wide(f) > 1 && !P.length)
        says.push(
          areEnds(f.V.map(mean), S, to),
          S.some((i) => f.V[i]!.some((_, j) => isEnd(f.V.flat(), i * wide(f) + j, to))),
        );
      if (P.length && f.shape !== "dots") for (const i of S) for (const j of P) says.push(isEnd(f.V[i]!, j, to));
      if (none(says)) return `${named(f, S)} ${isnt(S)} the one with the ${word}`;
      continue;
    }
    const P = from(q, at);
    if (P.length && P.length < f.pts.length) {
      const over = S.length ? S : every(f);
      says.push(
        areEnds(
          f.pts.map((_, j) => mean(over.map((i) => f.V[i]![j]))),
          P,
          to,
        ),
      );
      for (const j of P) for (const i of over) says.push(isEnd(f.V[i]!, j, to));
      if (none(says)) return `${list(P.map((j) => f.pts[j]!))} isn't where it was ${word}`;
    }
    void on;
  }
  // "The peak" and "the low point" by a mark: it has to be one.
  const t =
    on.i !== undefined && !c.ents.length
      ? /^\s*(?:the\s+)?(?:(?:highest|top|very)\s+)?(peak|high point|high|low point|low|dip|trough|top)\s*[.!]?$/i.exec(s)
      : null;
  if (t && on.i !== undefined) {
    const j = on.j ?? 0,
      way = /low|dip|trough/i.test(t[1]!) ? -1 : 1,
      v = [isEnd(f.V[on.i]!, j, way), isEnd(col(f, j), on.i, way), isEnd(f.V.flat(), on.i * wide(f) + j, way)];
    if (none(v)) return `its point isn't the ${t[1]}`;
  }
  return null;
}
/** Which rows "cold run" and "rural sites" are about: undefined when the words narrow nothing, and null when the names don't say. */
function among(f: Field, after: string): number[] | null | undefined {
  // "Least of the three feeds", with a fourth row that had none.
  const some = new RegExp(`^(?:\\s+[a-z]+){0,2}?\\s+of\\s+(?:all\\s+|the\\s+|our\\s+|my\\s+)*(${SOME})\\b`, "i").exec(after),
    fed = f.rows.flatMap((r, i) => (CONTROL.test(r) ? [] : [i]));
  if (some && fed.length > 1 && fed.length < f.rows.length && num(some[1]) === fed.length) return fed;
  const x = /^\s+([a-z][a-z-]+)\s+([a-z][a-z-]+)/i.exec(after);
  if (
    !x ||
    !meets(wordsOf(`${f.p.rowIs} ${f.p.rowsAre}`), x[2]!) ||
    meets(wordsOf(f.p.measure), x[1]!) ||
    /(?:ing|ed|paid)$|^(?:overall|single|average|mean|median|total|individual|other|of|in|on|at)$/i.test(x[1]!)
  )
    return undefined;
  const l = f.rows.flatMap((r, i) => (meets(wordsOf(r), x[1]!) ? [i] : []));
  return l.length ? l : null;
}
const sideOf1 = (f: Field, j: number): Field["sort"] => {
  const n = f.pts[j]!,
    m = measured(n);
  return fieldSort(m.unit ?? m.tail, m.name || n);
};
/** The places a word is about: "slowest from 256" is 256 and all after it. */
function from(q: Asked, word: number): number[] {
  const { f, c, on } = q,
    l = c.ents.filter((e) => e.of === "pt"),
    e = l.find((x) => x.at >= word) ?? l.at(-1);
  if (!e) return on.j !== undefined && !q.own ? [on.j] : [];
  if (f.shape === "lines" && e.ks.length === 1) {
    const by = c.s.slice(0, e.at);
    const later = /\bafter\s+(?:the\s+)?$/i.test(by) ? afterwards(f.pts, q.m.raw.slice(c.at + Math.max(0, e.at - 12), c.at + c.s.length)) : null;
    if (later?.length) return later;
    if (/\b(?:from|since|after|beyond|past)\s+(?:the\s+)?$/i.test(by)) return f.pts.map((_, j) => j).filter((j) => j >= e.ks[0]!);
    if (/\b(?:until|till|up to|before)\s+(?:the\s+)?$/i.test(by)) return f.pts.map((_, j) => j).filter((j) => j <= e.ks[0]!);
  }
  return e.ks;
}

const REST =
  /^\s*(?:any (?:of )?(?:the )?others?|any other|all (?:of )?the others?|(?:the|its) others?|the rest|everyone else|either of the others?|(?:either of )?the other (?:two|three|four|five|six|seven))\b(.{0,24})/i;
/** "Barley dropped more than wheat", "The south wall lost more heat than the east wall", "more than any other day's". */
function than(q: Asked): string | null {
  const { f, c, d } = q,
    t = /\b(?:than|outsold|outnumbered|outweighed|outscored|beats?|beating)\b/i.exec(c.s);
  if (!t) return null;
  const beat = !/^than$/i.test(t[0]),
    before = c.s.slice(0, t.index),
    after = c.s.slice(t.index + t[0].length),
    cmp = beat
      ? ({
          way: (/^beat/i.test(t[0]) ? f.good || (f.sort === "time" ? -1 : 1) : 1) as 1 | -1,
          at: t.index,
          end: t.index,
          word: t[0],
          verb: false,
        } satisfies Dir)
      : d.filter((x) => (!x.verb || x.got) && x.end <= t.index).at(-1);
  if (!cmp || NOT.test(c.s.slice(0, cmp.at))) return null;
  // The two words belong together, with a noun or a few names between them at most.
  if (
    !beat &&
    before
      .slice(cmp.end)
      .replace(new RegExp(`[${ROW}${PT}]+`, "g"), " x ")
      .split(/\s+/)
      .filter(Boolean).length > 9
  )
    return null;
  if (
    /^\s*(?:half|twice|double|three times|\d|we|i|they|expected|usual|normal|average|a (?:third|quarter|half))\b/i.test(after) &&
    !(f.limit !== undefined && /^\s*(?:(?:we|i|they)\s+)?expected\b/i.test(after))
  )
    return twice(q, cmp);
  const L = c.ents.filter((e) => e.end <= t.index),
    R = c.ents.filter((e) => e.at >= t.index),
    rest = REST.exec(after),
    verb = d.filter((x) => x.verb && x.end <= t.index).at(-1),
    of = (l: Ent[], k: "row" | "pt") => l.filter((e) => e.of === k);
  const A = of(L, "row").at(-1)?.ks ?? (q.own && !of(R, "row").length ? c.rows : q.rows.length < f.rows.length ? q.rows : []),
    B = rest ? every(f).filter((i) => !A.includes(i)) : (of(R, "row")[0]?.ks ?? []),
    X = of(L, "pt").at(-1)?.ks ?? [],
    Y = rest && !A.length ? f.pts.map((_, j) => j).filter((j) => !X.includes(j)) : (of(R, "pt")[0]?.ks ?? []);
  // "A fast minor tune scored higher than a slow major one": one cell against another.
  if (A.length && B.length && X.length && Y.length && !rest && wide(f) > 1 && f.shape !== "cloud") {
    const at = (I: number[], J: number[]) => mean(I.flatMap((i) => J.map((j) => f.V[i]![j]))),
      a = at(A, X),
      b = at(B, Y);
    return a !== null && b !== null && Math.sign(a - b) !== cmp.way ? `${named(f, A)} ${isnt(A)} ${cmp.word} than ${named(f, B)} there` : null;
  }
  // "Less than expected", "more than the limit".
  if (
    f.limit !== undefined &&
    !beat &&
    !B.length &&
    ((/^\s*(?:(?:we|i|they)\s+)?expected\b/i.test(after) && /\bexpect/i.test(f.p.limit!.name)) ||
      /^\s*(?:the|its|their|our)\s+(?:[a-z\d.,]+\s+){0,2}(?:limit|target|guideline|threshold|standard)\b/i.test(after))
  ) {
    const S = A.length ? A : q.rows,
      w = verb && /^(?:more|less)$/i.test(cmp.word) && f.sense && verb.way !== f.sense ? 0 : cmp.way;
    return w && S.length && none(S.flatMap((i) => f.V[i]!.map((v) => (v === null ? null : Math.sign(v - f.limit!) === w))))
      ? `${named(f, S)} ${isnt(S)} ${cmp.word} than ${f.limit}`
      : null;
  }
  const how =
      /^(?:more|less|better|worse|further|farther|faster)$/i.test(cmp.word) &&
      !nounAt(c.s, cmp.end) &&
      (verb || AFFECT.test(before.slice(0, cmp.at))),
    sum = rest && /\b(?:together|combined|put together|added)\b/i.test(rest[1]!);
  if (A.length && B.length && !A.some((i) => B.includes(i))) {
    const says: (boolean | null)[] = [],
      win = (a: number | null, b: number | null, w = cmp.way) => (a === null || b === null ? null : Math.sign(a - b) === w && !close(a, b));
    // Against each of the rest, or against two groups' averages.
    const beats = (v: (number | null)[]) =>
      rest && !sum
        ? A.map((i) => B.every((b) => win(v[i] ?? null, v[b] ?? null) !== false) && v[i] !== null).some(Boolean)
        : sum
          ? win(
              mean(A.map((i) => v[i])),
              B.reduce<number | null>((n, b) => (n === null || v[b] === null ? n : n + v[b]!), 0),
            )
          : win(mean(A.map((i) => v[i])), mean(B.map((i) => v[i])));
    if (how && wide(f) > 1) {
      const w = verb?.way ?? (f.good && /\b(?:help|benefit|improv|gain)\w*/i.test(before) ? f.good : 0),
        amount = /^(?:less)$/i.test(cmp.word) ? -1 : 1,
        D = f.V.map((_, i) => {
          const x = change(f, i);
          return x === null ? null : (w ? x * w : Math.abs(x)) * amount;
        }),
        one = (l: number[]) => mean(l.map((i) => D[i]));
      says.push(
        rest
          ? A.some((i) => B.every((b) => (D[i] ?? 0) >= (D[b] ?? 0)))
          : (() => {
              const a = one(A),
                b = one(B);
              return a === null || b === null ? null : a > b;
            })(),
      );
      if (none(says)) return `${named(f, A)} didn't change ${cmp.word} than ${rest ? "the rest" : named(f, B)}`;
      return null;
    }
    // "Music slowed typing more than talk radio did": further that way, whichever way it is.
    if (verb && wide(f) < 2 && f.shape === "dots" && /^(?:more|less)$/i.test(cmp.word) && !nounAt(c.s, cmp.end))
      return beats(col(f, 0).map((v) => (v === null ? null : v * verb.way))) === false
        ? `${named(f, A)} didn't go ${cmp.word} that way than ${rest ? "the rest" : named(f, B)}`
        : null;
    if (f.shape === "shares" && f.P && !/\bshare|\bproportion|\bpercentage|\brate|\blikel/i.test(c.s)) says.push(beats(f.P.map((r) => r[0] ?? null)));
    if (f.shape === "cloud") return null;
    const P = q.pts.length ? q.pts : f.V[0]!.map((_, j) => j);
    for (const j of P) says.push(beats(col(f, j)));
    if (P.length > 1) says.push(beats(f.V.map((r) => mean(P.map((j) => r[j])))));
    return none(says) ? `${named(f, A)} ${isnt(A)} ${cmp.word} than ${rest ? "the rest" : named(f, B)}` : null;
  }
  if (X.length && Y.length && !X.some((j) => Y.includes(j)) && f.shape !== "cloud") {
    const over = c.rows.length ? c.rows : q.rows.length ? q.rows : every(f),
      win = (r: (number | null)[]) => {
        const a = mean(X.map((j) => r[j])),
          b = rest ? null : mean(Y.map((j) => r[j]));
        return a === null
          ? null
          : rest
            ? Y.every((j) => r[j] === null || Math.sign(a - r[j]!) === cmp.way)
            : b === null
              ? null
              : Math.sign(a - b) === cmp.way;
      },
      says = over.map((i) => win(f.V[i]!));
    if (over.length > 1 && !c.rows.length && EACH_ROW(f, before)) {
      const bad = says.indexOf(false);
      return bad >= 0 ? `${f.rows[over[bad]!]!} ${isnt([0])} ${cmp.word} there` : null;
    }
    says.push(win(f.V[0]!.map((_, j) => mean(over.map((i) => f.V[i]![j])))));
    return none(says) ? `${list(X.map((j) => f.pts[j]!))} isn't ${cmp.word} than ${list(Y.map((j) => f.pts[j]!))}` : null;
  }
  return null;
}
/** "Mouldy in the bathroom before the kitchen": for days and times, before is less. */
function sooner(q: Asked): string | null {
  const { f, c } = q,
    z = f.sort === "time" && f.shape === "dots" ? /\b(first|last)\s*(?:$|[.,;]|of all\b|by far\b)/i.exec(c.s) : null,
    w = z ? c.ents.filter((e) => e.of === "row" && e.end <= z.index).at(-1) : undefined;
  if (
    z &&
    w &&
    w.ks.length < f.rows.length &&
    !negated(c, z.index) &&
    /[a-z]{3}/i.test(c.s.slice(w.end, z.index)) &&
    !/\bwho\b|\b(?:did|had|took|saw|heard|tested|measured|timed|tried|started)\s+(?:the\s+|with\s+)*$/i.test(c.s.slice(0, w.at)) &&
    !/\b(?:the|at|to|by|did|tested|measured|timed|tried)\s+$/i.test(c.s.slice(0, z.index)) &&
    areEnds(col(f, 0), w.ks, /first/i.test(z[1]!) ? -1 : 1) === false
  )
    return `${named(f, w.ks)} ${isnt(w.ks)} the ${z[1]!.toLowerCase()}`;
  const t = f.sort === "time" && f.shape === "dots" ? /\b(before|after|ahead of)\b/i.exec(c.s) : null;
  if (!t || negated(c, t.index)) return null;
  const A = c.ents.filter((e) => e.of === "row" && e.end <= t.index).at(-1)?.ks,
    B = c.ents.find((e) => e.of === "row" && e.at >= t.index && e.at - t.index < 14)?.ks;
  if (!A || !B || A.some((i) => B.includes(i))) return null;
  const a = mean(A.map((i) => f.V[i]![0])),
    b = mean(B.map((i) => f.V[i]![0]));
  return a !== null && b !== null && Math.sign(a - b) === (/after/i.test(t[1]!) ? -1 : 1)
    ? `${named(f, A)} didn't come ${t[1]} ${named(f, B)}`
    : null;
}
/** "Came closer to 9.81 than small swings did", "furthest from the target": how far each is from the line. */
function nearer(q: Asked): string | null {
  const { f, c } = q,
    t = /\b(closer|nearer|closest|nearest|further|farther|furthest|farthest)\s+(?:to|from)\b/i.exec(c.s);
  if (
    !t ||
    f.limit === undefined ||
    wide(f) > 1 ||
    f.shape === "cloud" ||
    f.shape === "shares" ||
    negated(c, t.index) ||
    (!ofLine(f, c.s.slice(t.index)) && !/^\s*(?:the\s+)?(?:accepted|expected|true|real|right|target|limit)\b/i.test(c.s.slice(t.index + t[0].length)))
  )
    return null;
  const far = /^f/i.test(t[1]!),
    D = f.V.map((r) => (r[0] === null || r[0] === undefined ? null : Math.abs(r[0] - f.limit!) * (far ? -1 : 1))),
    A = c.ents.filter((e) => e.of === "row" && e.end <= t.index).at(-1)?.ks ?? q.rows,
    B = c.ents.find((e) => e.of === "row" && e.at > t.index)?.ks ?? every(f).filter((i) => !A.includes(i));
  if (!A.length || !B.length || A.some((i) => B.includes(i))) return null;
  const a = mean(A.map((i) => D[i])),
    b = B.map((i) => D[i]).filter((x): x is number => x !== null && x !== undefined);
  if (a === null || !b.length) return null;
  return (/est$/i.test(t[1]!) ? b.some((x) => x < a && !close(x, a)) : a > mean(b)! && !b.some((x) => a < x))
    ? `${named(f, A)} ${isnt(A)} ${t[1]} to ${f.limit}`
    : null;
}
/** "Broke even in week five": below nothing the time before, and not then. */
function even(q: Asked): string | null {
  const { f, c } = q,
    t = /\b(?:broke even|breaks? even|(?:went|got|came) into (?:profit|the black)|(?:got |came )?out of the red)\b/i.exec(c.s),
    i = c.rows.length === 1 ? c.rows[0]! : f.rows.length === 1 ? 0 : -1;
  if (!t || i < 0 || f.shape !== "lines" || c.pts.length !== 1 || NOT.test(c.s) || !f.V.flat().some((v) => v !== null && v < 0)) return null;
  const j = c.pts[0]!,
    v = f.V[i]!,
    by = v
      .slice(0, j)
      .filter((x): x is number => x !== null)
      .at(-1);
  return v[j] !== null && v[j] !== undefined && (v[j]! < 0 || (by !== undefined && by >= 0))
    ? `it was ${f.p.rows[i]!.cells[j]!.text} at ${f.pts[j]}`
    : null;
}
/** Which end of the steps, and which end of the numbers: "Pupils who started highest gained most". */
function twoEnds(f: Field, m: Masked): string | null {
  if (!f.steps || wide(f) > 1 || m.ents.some((e) => e.of === "row") || NOT.test(m.s) || might(m.s)) return null;
  const l = [...m.s.matchAll(EST)].map((x) => x[1]!.toLowerCase()).filter((w) => !PLAIN.test(w));
  if (l.length !== 2) return null;
  const v = col(f, 0),
    up = f.steps.at(-1)! > f.steps[0]!,
    end = (w: string): number | null =>
      /^(?:highest|longest|most|oldest|biggest|largest|strongest|heaviest|deepest|thickest|hottest|warmest|top|best|furthest)$/.test(w)
        ? up
          ? f.steps!.length - 1
          : 0
        : /^(?:lowest|shortest|least|youngest|smallest|weakest|lightest|shallowest|thinnest|coldest|coolest|worst|nearest)$/.test(w)
          ? up
            ? 0
            : f.steps!.length - 1
          : null;
  const says = [
    [l[0]!, l[1]!],
    [l[1]!, l[0]!],
  ].map(([a, b]) => {
    const i = end(a!),
      w = wayOf(f, b!);
    return i === null || w === null ? null : isEnd(v, i, w);
  });
  return none(says) ? `the ${l[0]} aren't the ${l[1]}` : null;
}
/** "The widest hedge had the most species": the same one has to be at both ends. */
function tops(f: Field, m: Masked): string | null {
  if (NOT.test(m.s) || m.ents.some((e) => e.of === "row")) return null;
  const l = [...m.raw.matchAll(EST)].filter((x) => !PLAIN.test(x[1]!));
  if (l.length !== 2) return null;
  const kin = wordsOf(`${f.p.rowIs} ${f.p.rowsAre}`).filter((w) => !w.small);
  // The first says which one: "the widest hedge". The second says what it had.
  if (
    !kin.some((k) =>
      wordsOf(
        m.raw
          .slice(l[0]!.index + l[0]![0].length)
          .split(/\s+/)
          .slice(0, 4)
          .join(" "),
      ).some((x) => same(x, k)),
    )
  )
    return null;
  const ends1 = (x: RegExpMatchArray, j: number): number[] | null => {
    const w = sizeWay(f.pts[j]!, x[1]!) ?? wayOf({ ...f, sort: sideOf1(f, j), good: 0, stems: [] }, x[1]!);
    return w
      ? col(f, j)
          .map((_, i) => i)
          .filter((i) => isEnd(col(f, j), i, w) === true)
      : null;
  };
  const says = [
    [0, 1],
    [1, 0],
  ].map(([a, b]) => {
    const A = ends1(l[0]!, a!),
      B = ends1(l[1]!, b!);
    return A && B && (sizeWay(f.pts[a!]!, l[0]![1]!) !== null || sizeWay(f.pts[b!]!, l[0]![1]!) === null) ? A.some((i) => B.includes(i)) : null;
  });
  return none(says) ? `the ${l[0]![1]} isn't the one with the ${l[1]![1]}` : null;
}
const SIZES: [RegExp, RegExp, RegExp][] = [
  [/\bwid(?:e|th)/i, /^wide(?:r|st)$/, /^narrow(?:er|est)$/],
  [/\bheight|\btall/i, /^(?:tall|high)(?:er|est)$/, /^(?:short|low)(?:er|est)$/],
  [/\blength|\blong/i, /^long(?:er|est)$/, /^short(?:er|est)$/],
  [/\bdepth|\bdeep/i, /^deep(?:er|est)$/, /^shallow(?:er|est)$/],
  [/\bage\b|\bold/i, /^old(?:er|est)$/, /^(?:young|new)(?:er|est)$/],
  [/\bweigh|\bmass/i, /^heavi(?:er|est)$/, /^light(?:er|est)$/],
  [/\btemperature|°c/i, /^(?:warm|hott)(?:er|est)$/, /^(?:cold|cool)(?:er|est)$/],
  [/\barea|\bsize|\bvolume/i, /^(?:bigg|larg)(?:er|est)$/, /^small(?:er|est)$/],
];
/** "Narrowest" is the least width, whatever the width is of. */
const sizeWay = (name: string, word: string): 1 | -1 | null => {
  const s = SIZES.find(([n, a, b]) => n.test(name) && (a.test(word.toLowerCase()) || b.test(word.toLowerCase())));
  return s ? (s[1].test(word.toLowerCase()) ? 1 : -1) : null;
};
/** "Copper warmed more than twice as much as aluminium" says more, whatever the number of times. */
function twice(q: Asked, cmp: Dir): string | null {
  const { f, c } = q,
    as = /\bas\s+(?:(?:the|a)\s+)?$/i,
    B = c.ents.find((e) => e.of === "row" && e.at > cmp.end && as.test(c.s.slice(0, e.at)))?.ks,
    A = c.ents.filter((e) => e.of === "row" && e.end <= cmp.at).at(-1)?.ks ?? q.rows;
  if (!B || !A.length || A.some((i) => B.includes(i)) || wide(f) > 1) return null;
  const a = mean(A.map((i) => f.V[i]![0])),
    b = mean(B.map((i) => f.V[i]![0])),
    t = /^\s*than\s+(half|a third|a quarter|twice|double|three times|four times)\b/i.exec(c.s.slice(cmp.end))?.[1]?.toLowerCase(),
    x =
      ({ half: 0.5, "a third": 1 / 3, "a quarter": 0.25, twice: 2, double: 2, "three times": 3, "four times": 4 } as Record<string, number>)[
        t ?? ""
      ] ?? 1;
  return a !== null && b !== null && b > 0 && cmp.way * (a / (x * b) - 1) < -0.03
    ? `${named(f, A)} ${isnt(A)} ${cmp.word} than ${t ? `${t} of ` : ""}${named(f, B)}`
    : null;
}

const PARTS = /^(?:share|proportion|percentage|fraction)$/i;
/** The second of a pair comes after the first, so a row on its own may be said to be higher than it was. */
const LATER =
  /^(?:after|post|new|now|since|following|week|month|year|day|term|round|end|last|final|second|later|with|awake|(?:1[5-9]|20)\d\d)\b|\b(?:after|later)\b|^\d+$|\s\d+$/i;
/** "The new route was slower in the evening", "Fewer people noticed the sign after the move": the other one is what it is compared with. */
function bare(q: Asked): string | null {
  const { f, c, d } = q;
  if (
    /\bthan\b|\bas\b|\btimes\b|\btwice\b|\([^)]*$/i.test(c.s.slice(0, d.find((x) => !x.verb)?.end ?? 0)) ||
    /\bthan\b|\bas\b/i.test(c.s) ||
    f.shape === "cloud" ||
    /^\s*,?\s*(?:with|by|at|for)\b/i.test(c.s)
  )
    return null;
  const cmp = d.filter((x) => !x.verb);
  if (cmp.length !== 1 || negated(c, cmp[0]!.at)) return null;
  const x = cmp[0]!,
    noun = nounAt(c.s, x.end),
    verb = d.find((z) => z.verb);
  // "Practice helped the right hand more": how far that one went, against the rest.
  if (wide(f) > 1 && !noun && /^(?:more|less)$/i.test(x.word) && (verb || AFFECT.test(c.s.slice(0, x.at)))) {
    const lead = verb
        ? wordsOf(c.s.slice(0, verb.at).replace(new RegExp(`[${ROW}${PT}]+`, "g"), " "))
            .filter((z) => !z.small && z.n === undefined)
            .at(-1)
        : undefined,
      it = verb ? nounAt(c.s, verb.end) : undefined;
    // "Median pay rose more in these areas" is about pay, wherever these areas are.
    if (lead && !f.known.some((k) => same(k, lead)) && !(it && meets(f.known, it)) && !c.ents.some((e) => e.end <= verb!.at)) return null;
    const S = about(q, x.at, x.end),
      w = verb?.way ?? (f.good && /\b(?:help|benefit|improv|gain)\w*/i.test(c.s) ? f.good : 0),
      D = f.V.map((_, i) => {
        const z = change(f, i);
        return z === null ? null : (w ? z * w : Math.abs(z)) * x.way;
      });
    if (!S.length || S.length >= f.rows.length) return null;
    const a = mean(S.map((i) => D[i])),
      b = mean(
        every(f)
          .filter((i) => !S.includes(i))
          .map((i) => D[i]),
      );
    return a !== null && b !== null && a < b && !close(a, b) ? `${named(f, S)} didn't change ${x.word} than the rest` : null;
  }
  if (verb) return null;
  // "Each stronger dose", "homes with more people": it says which ones, and claims nothing.
  if (
    /\b(?:each|every|the|with|at|with each|from|of)\s+$/i.test(c.s.slice(0, x.at)) ||
    (noun &&
      !meets(f.known, noun) &&
      !/^(?:often|likely|people|pupils|students)$/i.test(noun) &&
      !(PARTS.test(noun) && f.shape === "shares") &&
      !/(?:ly)$/i.test(noun)) ||
    (HELD.test(c.s.slice(x.end, x.end + 2)) && !LEADS.test(q.m.raw.slice(c.at + x.end)))
  )
    return null;
  const S = about(q, x.at, x.end),
    P = q.pts.length ? q.pts : q.on.j !== undefined && !q.own ? [q.on.j] : [],
    says: (boolean | null)[] = [],
    win = (a: number | null | undefined, b: number | null | undefined) =>
      a === null || b === null || a === undefined || b === undefined ? null : Math.sign(a - b) === x.way;
  if (wide(f) > 1) {
    if (
      !P.length &&
      S.length &&
      S.length < f.rows.length &&
      !/\b(?:first|start|end|last|later|by then|at one point|sometimes|once|often)\b/i.test(c.s)
    ) {
      const rest = every(f).filter((i) => !S.includes(i)),
        at = (j: number) => win(mean(S.map((i) => f.V[i]![j])), mean(rest.map((i) => f.V[i]![j])));
      return none([
        win(mean(S.flatMap((i) => f.V[i]!)), mean(rest.flatMap((i) => f.V[i]!))),
        ...f.pts.map((_, j) => at(j)),
        ...(f.shape === "pairs" && LATER.test(f.pts[1]!) ? S.map((i) => win(f.V[i]![1], f.V[i]![0])) : []),
      ])
        ? `${named(f, S)} ${isnt(S)} ${x.word}`
        : null;
    }
    if (!P.length || P.length >= f.pts.length) return null;
    const rows = S.length ? S : every(f),
      rest = f.pts.map((_, j) => j).filter((j) => !P.includes(j));
    for (const i of rows)
      says.push(
        win(mean(P.map((j) => f.V[i]![j])), mean(rest.map((j) => f.V[i]![j]))),
        ...P.map((j) => (j ? win(f.V[i]![j], f.V[i]![0]) : null)),
        ...(rows.length < f.rows.length &&
        !(
          f.shape === "pairs" &&
          c.ents.find((e) => e.of === "pt") &&
          (c.ents[0]!.of === "pt" || /^(?:after|before|pre|post|since|following)\b/i.test(f.pts[P[0]!]!))
        )
          ? P.map((j) => win(f.V[i]![j], mean(f.V.filter((_, z) => z !== i).map((r) => r[j]))))
          : []),
      );
    return none(says) ? `it isn't ${x.word} at ${list(P.map((j) => f.pts[j]!))}` : null;
  }
  if (!S.length || S.length >= f.rows.length || (!q.own && q.on.i === undefined)) return null;
  const rest = every(f).filter((i) => !S.includes(i)),
    cols = f.shape === "shares" && f.P ? (noun && PARTS.test(noun) ? [col(f, 0)] : [col(f, 0), f.P.map((r) => r[0] ?? null)]) : [col(f, 0)];
  for (const v of cols) {
    const a = mean(S.map((i) => v[i]));
    says.push(win(a, mean(rest.map((i) => v[i]))), ...rest.map((i) => win(a, v[i])));
  }
  return none(says) ? `${named(f, S)} ${isnt(S)} ${x.word}` : null;
}

type Did = {
  say: string;
  is: (i: number) => boolean | null;
  /** The same said more loosely: ever over it, or not the other way. */ loose?: (i: number) => boolean | null;
  /** The same at one place. */ at?: (i: number, j: number) => boolean | null;
};
/** The words are about the line on the graph: a word for it, its own name, or its number in any unit of time. */
function ofLine(f: Field, s: string): boolean {
  const l = f.limit;
  if (l === undefined) return false;
  if (LINE.test(s) || new RegExp(`(?<![\\d.,])${String(l).replace(".", "\\.")}(?![\\d]|[.,]\\d)`).test(s.replace(/(\d),(?=\d{3})/g, "$1")))
    return true;
  const own = wordsOf(f.p.limit!.name.split(",")[0]!).filter((w) => !w.small && w.n === undefined),
    said = wordsOf(s);
  if (own.length > 1 && own.filter((w) => said.some((x) => same(x, w))).length > 1) return true;
  const to = SPAN[spanWord((f.unit ?? "").split(" ")[0])];
  return (
    !!to &&
    written(s).some((w) => {
      const u = SPAN[spanWord(w.unit ?? /^\s?-?([a-z]+)/i.exec(s.slice(w.end))?.[1])];
      return !!u && close((w.v * u) / to, l);
    })
  );
}
const LINE = /\b(?:limit|target|threshold|goal|standard|guideline|line|minimum|maximum|cut-?off|aim|brief|timetable|budget)\b/i;
/** Each thing a row can have done that these words may mean: went up, went down, was over the line, made a loss. */
function doing({ f, c, pts, d }: Asked): Did[] {
  const l = f.limit,
    s = c.s,
    about1 = ofLine(f, s);
  if (about1) {
    const cap =
        /\b(?:limit|guideline|maximum|threshold|budget|timetable|cut-?off)\b/i.test(`${s} ${f.p.limit!.name}`) || f.good < 0
          ? 1
          : f.good > 0 || (f.sort !== "time" && f.sort !== "cost")
            ? -1
            : 0,
      least = /\bat least\b|\bno (?:less|fewer|lower|shorter) than\b/i.test(s),
      atMost = /\bat most\b|\bno (?:more|higher|longer) than\b/i.test(s),
      over =
        !least &&
        !atMost &&
        /\b(?:over|above|past|exceed\w*|beyond|more than|higher than|longer than|passed|broke(?!\s+(?:below|above|under|over|at|before|down)))\b/i.test(
          s,
        ),
      under = !least && !atMost && /\b(?:under|below|within|less than|lower than|shorter than|short of)\b/i.test(s),
      missed = /\b(?:miss(?:ed|es)?|fail(?:ed|s)?|broke(?!\s+(?:below|above|under|over|at|before|down)))\b/i.test(s),
      met = least || atMost || /\b(?:me(?:t|ets?)|hits?|ke(?:pt|eps?) to|reach(?:ed|es)?|clear(?:ed|s)?|beats?)\b/i.test(s),
      way = least ? 1 : atMost ? -1 : over && !under ? 1 : under && !over ? -1 : missed ? cap : met ? -cap : 0;
    if (!way) return [];
    const at = (v: number | null | undefined) =>
        v === null || v === undefined ? null : way > 0 ? v > l! || (met && close(v, l!)) : v < l! || (met && close(v, l!)),
      till = pts.length === 1 && pts[0]! > 0 && new RegExp(`\\b(?:until|till|up to|before)\\s+(?:the\\s+)?${PT}`, "i").test(s),
      cols = till ? f.pts.map((_, j) => j).slice(0, pts[0]) : pts.length ? pts : f.V[0]!.map((_, j) => j),
      stay = /\b(?:stay\w*|kept|remain\w*|always|every|never)\b/i.test(s),
      seen = (i: number) => cols.map((j) => at(f.V[i]![j])).filter((x): x is boolean => x !== null);
    return [
      {
        say: `${way > 0 ? "over" : "under"} ${l}`,
        is: (i) => {
          const v = seen(i);
          return v.length ? (stay || till ? v.every(Boolean) : v.at(-1)!) : null;
        },
        loose: (i) => {
          const v = seen(i);
          return v.length ? (till ? v.every(Boolean) : v.some(Boolean)) : null;
        },
        at: (i, j) => at(f.V[i]![j]),
      },
    ];
  }
  const low = f.V.flat().some((v) => v !== null && v < 0),
    sign = (w: 1 | -1, say: string): Did => ({
      say,
      is: (i) => {
        const v = mean(f.V[i]!);
        return v === null ? null : Math.sign(v) === w;
      },
    });
  if (low && /\b(?:made a loss|lost money|in the red|ran at a loss|below zero|below nothing)\b/i.test(s)) return [sign(-1, "made a loss")];
  if (low && /\b(?:made (?:a profit|money)|in profit|in the black)\b/i.test(s)) return [sign(1, "made a profit")];
  const verb = d.filter((x) => x.verb).at(-1),
    adj = d.filter((x) => !x.verb).at(-1);
  if (/\bthan\b/i.test(s) && adj) {
    const t = s.search(/\bthan\b/i),
      B = c.ents.find((e) => e.of === "row" && e.at > t)?.ks;
    if (B)
      return [
        {
          say: `${adj.word} than ${named(f, B)}`,
          is: (i) => {
            if (B.includes(i)) return null;
            const a = mean(f.V[i]!),
              b = mean(B.map((k) => mean(f.V[k]!)));
            return a === null || b === null ? null : Math.sign(a - b) === adj.way;
          },
        },
      ];
  }
  if (wide(f) < 2) return f.signed && verb ? [sign(verb.way, `went ${verb.way > 0 ? "up" : "down"}`)] : [];
  // "Own brand was cheaper for all four": one place across against the other.
  const out: Did[] = [],
    P = pts.length === 1 && f.shape === "pairs" ? pts[0]! : -1;
  if (P >= 0 && adj)
    return [
      {
        say: `${adj.word} for ${f.pts[P]}`,
        is: (i) => {
          const a = f.V[i]![P],
            b = f.V[i]![1 - P];
          return a === null || b === null || a === undefined || b === undefined ? null : Math.sign(a - b) === adj.way;
        },
      },
    ];
  const x = verb ?? adj;
  if (x)
    out.push({
      say: `went ${x.way > 0 ? "up" : "down"}`,
      is: (i) => {
        const z = change(f, i);
        return z === null ? null : Math.sign(z) === x.way;
      },
      loose: (i) => {
        const z = change(f, i);
        return z === null ? null : Math.sign(z) !== -x.way;
      },
    });
  return out;
}
const FOLK =
  /\b(?:person|people|pupils?|students?|players?|runners?|patients?|participants?|child(?:ren)?|members?|volunteers?|teachers?|swimmers?|drivers?|adults?|m[ae]n|wom[ae]n|friends?|riders?|cyclists?|athletes?|readers?|listeners?|subjects?|workers?|parents?)\b/i;
/** What the places along the bottom are called: "Day" of Day 1 to Day 4, "month" of January to June. */
function placesOf(f: Field): Word[] {
  const W = f.pts.map((n) => wordsOf(n)),
    all = (t: RegExp) => f.pts.every((n) => t.test(n)),
    kind = all(/^(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?$/i)
      ? "day"
      : all(/^(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*$/i)
        ? "month"
        : all(/^(?:1[5-9]|20)\d\d$/)
          ? "year"
          : "";
  return [...wordsOf(`${f.p.acrossName ?? ""} ${kind}`), ...(W[0] ?? []).filter((w) => W.every((l) => l.some((o) => o.w === w.w)))].filter(
    (w) => !w.small && w.n === undefined,
  );
}
/** "Every day but one", "until day 3", "nearly always": not a claim about the whole of it. */
const PARTLY =
  /\b(?:but|except\w*|apart from|other than|bar|until|till|up to|since|from|before|after|once|by|at first|for (?:the )?(?:first|last|most|a|\d+|two|three|four|five|six)|most|mostly|usually|often|in the end|at the end|overall|on average)\b/i;
/** "Both shops", "all four classes", "every room": said of each row. */
const EACH_ROW = (f: Field, s: string): boolean => {
  const m = new RegExp(`\\b(?:both|all|every|each)(?:\\s+(?:of\\s+)?(?:the\\s+|our\\s+)?(?:(?:${SOME})\\s+)?([a-z]+))?`, "i").exec(s),
    kinds = wordsOf(`${f.p.rowsAre} ${f.p.rowIs}`).filter((w) => !w.small);
  return !!m && ((/^both/i.test(m[0]) && f.rows.length === 2) || (!!m[1] && wordsOf(m[1]).some((x) => kinds.some((k) => same(x, k)))));
};
/** Who "both desks", "each ward", "all three sites" or "neither club" is about: every row, or the rows with that word in their names. Null where the words count something else, or another number of them. */
function ofEach(f: Field, c: Clause, whole: Masked): { S: number[]; none: boolean; how: string } | null {
  const m = new RegExp(
    `\\b(both|each|every|all|neither|none|not one|no)\\b(?:\\s+of)?(?:\\s+(?:the|our|these|those))?(\\s+other)?(?:\\s+(${SOME}))?\\s+([a-z][a-z-]+)(?:\\s+([a-z][a-z-]+))?`,
    "i",
  ).exec(c.s);
  if (!m || f.rows.length < 2 || !["pairs", "lines"].includes(f.shape) || c.rows.length || HELD.test(c.s.slice(0, m.index))) return null;
  // "The entrance lost daylight while every other room gained": every room but the ones the sentence has named.
  const but = m[2] ? new Set(clausesOf(whole).flatMap((q) => q.rows)) : null;
  if (but && !but.size) return null;
  const how = m[1]!.toLowerCase(),
    n = how === "both" || how === "neither" ? 2 : m[3] ? num(m[3]) : undefined,
    kinds = wordsOf(`${f.p.rowsAre} ${f.p.rowIs}`).filter((w) => !w.small),
    none = /^n/.test(how);
  if ((how === "no" && !m[4]) || (/^n(?:one|ot one)/.test(how) && !/\bof\b/i.test(m[0]))) return null;
  for (const word of [m[5], m[4]]) {
    const w = wordsOf(word ?? "").filter((x) => !x.small && x.n === undefined);
    if (!w.length) continue;
    const all = kinds.some((k) => w.some((x) => same(x, k)))
        ? every(f)
        : every(f).filter((i) => wordsOf(f.rows[i]!).some((o) => w.some((x) => same(x, o)))),
      S = all.filter((i) => !but?.has(i));
    if (S.length > 1 && (n === undefined || n === S.length))
      return { S, none, how: squash(m[0].slice(0, m[0].toLowerCase().indexOf(word!.toLowerCase()) + word!.length)) };
  }
  return null;
}
/** "Falls dropped on all three wards", "neither desk got slower": each of them is asked, and one that says otherwise is enough. */
function eachWay(q: Asked, k: { S: number[]; none: boolean; how: string }): string | null {
  const { f, c, d } = q,
    s = c.s,
    at = s.toLowerCase().indexOf(k.how.toLowerCase());
  if (
    c.pts.length ||
    /\bthan\b|\bbut\b|\bexcept\b|\bapart from\b|\b(?:nearly|almost|about)\b/i.test(s) ||
    BARRED(q).length ||
    new Set(d.map((x) => x.way)).size !== 1 ||
    !d[0]!.way
  )
    return null;
  const x = d[0]!;
  if (
    (!x.verb && !/\b(?:had|has|have|got|gets?|saw|see|sees|were|was|became|turned|recorded|made|took|takes?)\b/i.test(s.slice(0, x.at))) ||
    NOT.test(k.none ? s.slice(at + k.how.length) : s)
  )
    return null;
  if (f.shape === "pairs" && LATER.test(f.pts[0]!) && !LATER.test(f.pts[1]!)) return null;
  const V = k.S.map((i) => change(f, i)),
    did = k.S.filter((_, j) => V[j] !== null && Math.sign(V[j]!) === x.way),
    not = k.S.filter((_, j) => V[j] !== null && Math.sign(V[j]!) !== x.way);
  return k.none ? (did.length ? `"${k.how}", and ${named(f, did)} did` : null) : not.length ? `"${k.how}", and ${named(f, not)} didn't` : null;
}
/** The rows bear a "both", an "each" or a "neither" out: true, false, or null where nothing of the kind is said. */
export function eachBorne(f: Field, m: Masked, c: Clause): boolean | null {
  const k = ofEach(f, c, m);
  if (!k) return null;
  const d = dirs(f, c.s),
    q: Asked = { f, m, c, k: 0, on: {}, rows: k.S, own: true, met: true, lone: false, pts: c.pts, d },
    back = d.map((x) => ({ ...x, way: -x.way as Dir["way"] })),
    no = eachWay(q, k);
  return no ? false : eachWay({ ...q, d: back }, k) ? true : null;
}
const NTH: Record<string, number> = book({ first: 1, top: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, last: -1, bottom: -1 }),
  NTHS = Object.keys(NTH).join("|"),
  CONTROL = /^(?:no|not|without|none|never|untreated|unfed|plain|bare|control)\b|\bcontrol\b/i;
/** "Came second to compost", "finished last", "went from third to first", "led until June": where it stood among the rest. */
function standing(q: Asked): string | null {
  const { f, c } = q,
    s = c.s;
  if (f.shape === "cloud" || f.rows.length < 2 || NOT.test(s) || /\bjoint\b|\bequal\b|\btied\b/i.test(s)) return null;
  const low = f.good < 0 || (f.good === 0 && (f.sort === "time" || f.sort === "cost" || f.sort === "place")),
    ways: (1 | -1)[] = f.good > 0 || (!low && (f.count || f.unit === "%")) ? [1] : [1, -1];
  // Its place on one column, counted from one end, among all the rows or among those that aren't the control.
  const at = (v: (number | null)[], i: number, k: number, way: 1 | -1, I: number[]): boolean | null => {
    const x = v[i];
    if (x === null || x === undefined || !I.includes(i)) return null;
    const l = I.map((z) => v[z]).filter((z): z is number => z !== null && z !== undefined),
      over = l.filter((z) => (z - x) * way > 0 && !close(z, x)).length,
      same1 = l.filter((z) => close(z, x)).length,
      want = k < 0 ? l.length : k;
    return want > over && want <= over + same1;
  };
  const sets = (i: number) => {
    const all = every(f),
      some = all.filter((z) => !CONTROL.test(f.rows[z]!));
    return some.length > 1 && some.length < all.length && some.includes(i) ? [all, some] : [all];
  };
  const from =
      f.shape === "lines" || f.shape === "pairs" ? new RegExp(`\\bfrom\\s+(${NTHS})(?:\\s+place)?\\s+to\\s+(${NTHS})\\b`, "i").exec(s) : null,
    S0 = from ? about(q, from.index) : [];
  if (from && S0.length === 1 && f.rows.length > 2) {
    const i = S0[0]!,
      [a, b] = [NTH[from[1]!.toLowerCase()]!, NTH[from[2]!.toLowerCase()]!],
      n = wide(f),
      end = c.pts.at(-1) ?? n - 1,
      starts = c.pts.length > 1 ? [c.pts[0]!] : [0, Math.max(0, end - 1)],
      ok = ways.some((w) => sets(i).some((I) => starts.some((x) => at(col(f, x), i, a, w, I) !== false) && at(col(f, end), i, b, w, I) !== false));
    return ok ? null : `${f.rows[i]!} didn't go from ${from[1]!.toLowerCase()} to ${from[2]!.toLowerCase()}`;
  }
  const t =
      f.rows.length > 2
        ? new RegExp(
            `\\b(?:came|comes?|finish(?:ed|es)|ranked|ranks|placed)\\s+(?:in\\s+)?(${NTHS})\\b(?=\\s*(?:$|[,.;:)${PT}]|(?:place|overall|of|in|at|on|for|by|after|before|when|with|to|behind)\\b))`,
            "i",
          ).exec(s)
        : null,
    S = t ? about(q, t.index) : [];
  if (t && S.length === 1) {
    const i = S[0]!,
      k = NTH[t[1]!.toLowerCase()]!,
      B = new RegExp(`^\\s+(?:to|behind)\\s+(?:the\\s+)?(?=${ROW})`, "i").test(s.slice(t.index + t[0].length))
        ? (c.ents.find((e) => e.of === "row" && e.at >= t.index + t[0].length)?.ks ?? [])
        : [],
      J = c.pts.length ? c.pts : col(f, 0).length ? f.V[0]!.map((_, j) => j) : [],
      cols = [...J.map((j) => col(f, j)), ...(J.length > 1 ? [f.V.map((r) => mean(J.map((j) => r[j])))] : [])];
    const ok = cols.some((v) =>
      ways.some((w) => sets(i).some((I) => at(v, i, k, w, I) !== false && (B.length !== 1 || k < 2 || at(v, B[0]!, k - 1, w, I) !== false))),
    );
    return ok ? null : `${f.rows[i]!} didn't come ${t[1]!.toLowerCase()}${B.length === 1 ? ` to ${f.rows[B[0]!]!}` : ""}`;
  }
  // "The cafe led until June".
  const led =
      f.shape === "lines" && wide(f) > 2
        ? /\b(?:led|leads|(?:was|were|stayed|kept|remained)\s+(?:always\s+|still\s+)?(?:in front|ahead|in the lead|behind))\b(?!\s+(?:to|by|of the)\b)/i.exec(
            s,
          )
        : null,
    L = led ? about(q, led.index) : [];
  if (!led || L.length !== 1) return null;
  const i = L[0]!,
    rest = s.slice(led.index + led[0].length),
    /* "Behind the others", with one of them named. */ back = /behind$/i.test(led[0]) ? -1 : 1,
    one = c.ents.find(
      (e) => e.of === "row" && e.at >= led.index + led[0].length && /^\s*(?:of\s+)?(?:the\s+)?$/i.test(s.slice(led.index + led[0].length, e.at)),
    )?.ks,
    n = wide(f),
    p = c.pts[0],
    till = p !== undefined && /\b(?:until|till|up to|before)\b/i.test(rest),
    since = p !== undefined && /\b(?:from|since|after)\b/i.test(rest),
    all =
      (c.pts.length === 0 && /\b(?:all|every|each|whole|entire|throughout|always|start to finish)\b/i.test(`${led[0]} ${rest}`)) ||
      /\balways\s+$/i.test(s.slice(0, led.index)),
    J = till
      ? f.pts.map((_, j) => j).slice(0, p)
      : since
        ? f.pts.map((_, j) => j).slice(p)
        : c.pts.length
          ? c.pts
          : all
            ? f.pts.map((_, j) => j)
            : [];
  if (!J.length || (J.length === n && !all && !since) || (back < 0 && !one)) return null;
  // "After the 1740s" starts in 1750, and "after 1740" may or may not take 1740 in: a block that starts inside what the title leaves out is no reason to refuse it.
  const J1 = till ? null : afterwards(f.pts, q.m.raw.slice(c.at + led.index, c.at + s.length));
  const front = (j: number, w: 1 | -1, k: number) => {
    const x = f.V[i]![j],
      o = (one ?? every(f)).filter((z) => z !== i).map((z) => f.V[z]![j]);
    return x === null || x === undefined || o.every((z) => z === null || z === undefined || (x - z) * w > 0 || close(x, z)) || k < 0;
  };
  return ways.some((w) => (J1?.length ? J1 : J).every((j) => front(j, (w * back) as 1 | -1, 1)))
    ? null
    : `${f.rows[i]!} wasn't ${back < 0 ? "behind" : "in front"} there`;
}
/** The words name what was counted and not the whole it is of: "yeses", of people asked. */
const ofPart = (f: Field, w: string): boolean => meets(wordsOf(f.p.across[0]?.name ?? ""), w) && !meets(wordsOf(f.p.across[1]?.name ?? ""), w);
/** "Heart rate fell by 3 bpm on Wednesdays", when it fell by 8. */
function stepBy(q: Asked): string | null {
  const { f, c, d } = q,
    s = c.s,
    v = d.filter((x) => x.verb).at(-1);
  if (
    !v ||
    (f.shape !== "pairs" && f.shape !== "lines") ||
    wide(f) < 2 ||
    negated(c, v.at) ||
    /\bthan\b|\beach\b|\bevery\b|\ba (?:day|week|month|year|time)\b|\bper\b|\btotal\b|\bbetween\b/i.test(s)
  )
    return null;
  const m = /^\s+(?:[a-z]+\s+){0,2}?by\s+(?:(about|around|nearly|almost|roughly|over|more than|just under|just over|only|just)\s+)?/i.exec(
    s.slice(v.end),
  );
  if (!m) return null;
  const from = v.end + m[0].length,
    w = written(s).find((x) => x.at - from >= 0 && x.at - from < 2 && /\d/.test(x.text));
  if (!w || (w.unit && f.unit && w.unit !== "%" && w.unit !== "points" && !sameUnit(w.unit, f.unit))) return null;
  const after = nounAt(s, w.end);
  if (!w.unit && f.unit && after && !meets(f.known, after)) return null;
  const S = c.rows.length ? c.rows : q.rows.length ? q.rows : f.rows.length === 1 ? [0] : [];
  if (S.length !== 1) return null;
  const r = f.V[S[0]!]!,
    n = r.length,
    ends1 =
      c.pts.length > 1
        ? [[c.pts[0]!, c.pts.at(-1)!]]
        : c.pts.length === 1
          ? [
              [0, c.pts[0]!],
              [c.pts[0]! - 1, c.pts[0]!],
              [c.pts[0]!, n - 1],
              [0, n - 1],
            ]
          : [[0, n - 1], ...r.map((_, j) => [j - 1, j]), ...r.map((_, j) => [0, j]), ...r.map((_, j) => [j, n - 1])];
  const slack = m[1] && !/only|just$/i.test(m[1]) ? 0.12 : 0,
    is = (got: number) => Math.abs(got - Math.abs(w.v)) <= Math.max(0.5 * 10 ** -w.dp + 1e-9, slack * Math.abs(w.v)),
    l = ends1.flatMap(([a, b]) => {
      const x = r[a!],
        y = r[b!];
      return a === undefined || a < 0 || a === b || x === null || y === null || x === undefined || y === undefined
        ? []
        : [Math.abs(y - x), ...(x ? [Math.abs((100 * (y - x)) / x)] : [])];
    });
  if (!l.length || l.some(is)) return null;
  const whole = change(f, S[0]!);
  return whole === null
    ? null
    : `${f.rows[S[0]!]!} changed by ${Math.abs(whole).toFixed(Math.max(0, ...f.p.rows[S[0]!]!.cells.map((x) => x?.dp ?? 0)))}`;
}
/** "18 of 24 finished in the canteen" with another room's count, "everyone in the hall finished" when some didn't. */
function ofShare(q: Asked): string | null {
  const { f, c } = q,
    s = c.s,
    /* "up from 9" isn't the row "Up to 5" */ named1 = [
      ...new Set(c.ents.filter((e) => e.of === "row" && /[a-z]{3}|\d/i.test(q.m.raw.slice(c.at + e.at, c.at + e.end))).flatMap((e) => e.ks)),
    ];
  if (f.shape !== "shares" || !f.P || named1.length !== 1) return null;
  const i = named1[0]!,
    [part, whole] = [f.P[i]![0], f.P[i]![1]];
  if (part === null || part === undefined || whole === null || whole === undefined) return null;
  const two = /(?<![\d.,])(\d[\d,]*)\s+(?:out\s+)?of\s+(?:the\s+|all\s+)?(\d[\d,]*)(?![\d.,]*\d|\s*%)/i.exec(s);
  if (two && !NOT.test(s)) {
    const [a, b] = [two[1]!, two[2]!].map((x) => Number(x.replace(/,/g, ""))) as [number, number];
    if (
      !(close(a, part) && close(b, whole)) &&
      !(close(a, whole - part) && close(b, whole)) &&
      f.P.some((r, k) => k !== i && r[0] === a && r[1] === b)
    )
      return `${two[0]} isn't ${f.rows[i]!}`;
  }
  const fold = FOLD.map(([re, x]) => ({ at: re.exec(s), x })).find((x) => x.at && /times|twice|half|\bthe\b|\bas\b/i.test(x.at[0])),
    A = fold ? q.m.ents.filter((e) => e.of === "row" && e.end <= c.at + fold.at!.index).at(-1)?.ks : undefined,
    B = fold ? c.ents.find((e) => e.of === "row" && e.at >= fold.at!.index + fold.at![0].length)?.ks : undefined;
  if (
    fold &&
    A?.length === 1 &&
    B?.length === 1 &&
    A[0] !== B[0] &&
    !NOT.test(s) &&
    !/\bmore than\s+$|\bover\s+$|\bless than\s+$|\bunder\s+$/i.test(s.slice(0, fold.at!.index))
  ) {
    const l = [f.V[A[0]!]![0]! / f.V[B[0]!]![0]!, f.P[A[0]!]![0]! / f.P[B[0]!]![0]!, f.P[A[0]!]![1]! / f.P[B[0]!]![1]!].filter(Number.isFinite);
    if (
      l.length &&
      !l.some(
        (x) =>
          Math.abs(x / fold.x - 1) <= 0.22 || (Math.abs(1 / x / fold.x - 1) <= 0.22 && fold.x > 1 && /\b(?:less|fewer|lower|smaller)\b/i.test(s)),
      )
    )
      return `${f.rows[A[0]!]!} is ${l[0]!.toFixed(1)} times ${f.rows[B[0]!]!}`;
  }
  const each = new RegExp(`\\b(?:every|all(?:\\s+the)?)\\s+(?=${ROW})`, "i").exec(s);
  if (
    each &&
    part !== whole &&
    !NOT.test(s) &&
    !/\b(?:most|half)\s+(?:of\s+)?$/i.test(s.slice(0, each.index)) &&
    wordsOf(s.slice(each.index)).some((x) =>
      wordsOf(`${f.p.across[0]?.name ?? ""} ${f.p.measure}`).some((k) => !k.small && k.n === undefined && same(x, k)),
    )
  )
    return `${part} of ${whole} did`;
  const body = /\b(?:(everyone|everybody|all of them)|(?:nobody|no one|no-one|none of them))\b(?!\s+else)/i.exec(s),
    did = wordsOf(`${f.p.across[0]?.name ?? ""} ${f.p.measure}`).filter((w) => !w.small && w.n === undefined),
    rest = body ? wordsOf(s.slice(body.index + body[0].length)) : [];
  if (body && !/\bnot\b|n't\b|\b(?:nearly|almost)\b/i.test(s) && rest.some((x) => did.some((k) => same(x, k))))
    return body[1] ? (part === whole ? null : `${part} of ${whole} did`) : part === 0 ? null : `${part} did`;
  return null;
}
const BAR = new RegExp(`^\\s*,?\\s*(?:but|except|bar|save|apart from)\\s+(?:for\\s+|on\\s+)?(?:the\\s+)?(?:one|two|three|first|last|${PT})`, "i");
/** "Every day", "on all four days", "always", "never", "week after week": one place that says otherwise is enough. */
function throughout(q: Asked): string | null {
  const { f, c, d } = q,
    n = wide(f);
  if (f.shape !== "lines" || n < 3 || c.pts.length) return null;
  const s = c.s,
    names = placesOf(f),
    here = (w?: string) => !!w && wordsOf(w).some((x) => names.some((o) => same(o, x))),
    last = f.p.across.at(-1)?.at;
  const each = /\b(?:every|each)\s+(?:single\s+)?([a-z]+)\b/i.exec(s),
    all = new RegExp(`\\ball\\s+(?:of\\s+)?(?:the\\s+)?(${SOME})\\s+([a-z]+)\\b`, "i").exec(s),
    run = /\b([a-z]+)\s+(?:after|by)\s+\1\b/i.exec(s),
    never = /\b(?:never|at no (?:point|time))\b/i.exec(s),
    always =
      /\b(?:always|throughout|(?:all|the whole|the entire)\s+(?:day|week|month|term|season|year|spring|summer|autumn|winter|time|way)|from start to finish|all the way (?:along|through)|stay(?:s|ed)?|remain(?:s|ed)?|kept)\b/i.exec(
        s,
      ),
    count1 = num(all?.[1]);
  const hit = here(each?.[1])
    ? each
    : all && count1 !== undefined && (count1 === n || count1 === last) && here(all[2])
      ? all
      : here(run?.[1])
        ? run
        : (never ?? always);
  if (!hit) return null;
  const rest = `${s.slice(0, hit.index)} ${s.slice(hit.index + hit[0].length)}`;
  if (
    PARTLY.test(rest.replace(/\b(?:for|on|over|in|at)\s+all\b/i, " ")) ||
    NOT.test(rest.replace(/\bnever\b/gi, " ")) ||
    MIGHT.test(rest) ||
    BAR.test(q.m.s.slice(c.at + s.length))
  )
    return null;
  const S = c.rows.length ? c.rows : q.rows.length ? q.rows : f.rows.length === 1 ? [0] : [],
    where = (j: number) => `at ${f.pts[j]!}`,
    seen = (is: (i: number, j: number) => boolean | null): [number, number] | null => {
      for (const i of S) for (let j = 0; j < n; j++) if (is(i, j) === false) return [i, j];
      return null;
    };
  // On one side of the line all the way along.
  const side = f.limit !== undefined && ofLine(f, s) ? doing(q).filter((x) => x.at) : [];
  if (side.length === 1) {
    if (never && !/\b(?:over|above|past|exceed\w*|beyond|below|under|(?:more|less|higher|lower) than)\b/i.test(s)) return null;
    const x = side[0]!,
      bad = seen((i, j) => {
        const v = x.at!(i, j);
        return v === null ? null : never ? !v : v;
      });
    return bad ? `${f.rows[bad[0]]!} ${never ? "is" : "isn't"} ${x.say} ${where(bad[1])}` : null;
  }
  if (never) return null;
  // Ahead of another all the way along: by where it stands, or by what each step added.
  const t = /\b(?:than|outsold|outnumbered|outweighed|outscored|beats?|beating)\b/i.exec(s);
  if (t) {
    const than1 = /^than$/i.test(t[0]),
      cmp = than1 ? d.filter((x) => (!x.verb || x.got) && x.end <= t.index).at(-1) : undefined,
      way = than1 ? cmp?.way : /^beat/i.test(t[0]) ? f.good || (f.sort === "time" ? -1 : 1) : 1,
      after = s.slice(t.index + t[0].length);
    if (!way) return null;
    const A = c.ents.filter((e) => e.of === "row" && e.end <= t.index).at(-1)?.ks ?? (q.rows.length < f.rows.length ? q.rows : []),
      B = REST.test(after) ? every(f).filter((i) => !A.includes(i)) : (c.ents.find((e) => e.of === "row" && e.at >= t.index)?.ks ?? []);
    if (!A.length || !B.length || A.some((i) => B.includes(i)) || /\b(?:together|combined|put together|added)\b/i.test(after)) return null;
    const verb = d.filter((x) => x.verb && x.end <= t.index).at(-1),
      wins = (get: (i: number, j: number) => number | null, w: number, from: number): number => {
        for (let j = from; j < n; j++) {
          const a = mean(A.map((i) => get(i, j))),
            l = REST.test(after) ? B.map((i) => get(i, j)) : [mean(B.map((i) => get(i, j)))];
          if (a !== null && l.some((b) => b !== null && (Math.sign(a - b) !== w || close(a, b)))) return j;
        }
        return -1;
      };
    const at = wins((i, j) => f.V[i]![j] ?? null, way, 0);
    if (at < 0) return null;
    if (
      verb &&
      wins(
        (i, j) => {
          const a = f.V[i]![j - 1],
            b = f.V[i]![j];
          return a === null || b === null || a === undefined || b === undefined ? null : (b - a) * verb.way;
        },
        cmp && /^(?:less)$/i.test(cmp.word) ? -1 : 1,
        1,
      ) < 0
    )
      return null;
    return `${named(f, A)} ${isnt(A)} ${cmp?.word ?? "ahead"} ${than1 ? "than" : "of"} ${REST.test(after) ? "the rest" : named(f, B)} ${where(at)}`;
  }
  // "Grew week after week": no step the other way.
  const v = run && hit === run ? d.filter((x) => x.verb).at(-1) : undefined;
  if (!v || f.sense || !S.length) return null;
  for (const i of S)
    for (let j = 1; j < n; j++) {
      const a = f.V[i]![j - 1],
        b = f.V[i]![j];
      if (a !== null && b !== null && a !== undefined && b !== undefined && Math.sign(b - a) === -v.way)
        return `${f.rows[i]!} went the other way ${where(j)}`;
    }
  return null;
}
/** "Nobody disagreed": the number under that answer has to be nothing. */
function nobody({ f, c, rows, own }: Asked): string | null {
  const t =
      f.shape === "lines" || f.shape === "pairs"
        ? new RegExp(`\\b(?:nobody|no one|no-one|none|no (?:people|pupils|students|players|visitors|patients))\\s+(?=${PT})`, "i").exec(c.s)
        : null,
    e = t ? c.ents.find((x) => x.of === "pt" && x.at === t.index + t[0].length) : undefined;
  if (!e || (!f.count && f.unit !== "%")) return null;
  const v = (own ? rows : every(f)).flatMap((i) => e.ks.map((j) => f.V[i]![j])).filter((x): x is number => x !== null && x !== undefined);
  return v.length && v.every((x) => x > 0) ? `${Math.min(...v)} did` : null;
}
/** "In every class but 7C": the ones left out by name. */
const BARRED = (q: Asked): number[] => {
  const end = q.c.at + q.c.s.length,
    m = /^\s*,?\s*(?:but|except|bar|save|apart from)\s+(?:for\s+|in\s+|on\s+|at\s+)?(?:the\s+)?/i.exec(q.m.s.slice(end)),
    e = m ? q.m.ents.find((x) => x.of === "row" && x.at === end + m[0].length) : undefined;
  return e?.ks ?? [];
};
/** "Four of seven rose", "all four rooms", "only two", "no stall", "13 of 16 dogs". */
function howMany(q: Asked): string | null {
  const { f, c } = q;
  if (f.rows.length < 2 || f.shape === "cloud" || f.shape === "shares") return null;
  const N = f.rows.length,
    s = c.s,
    does = doing(q);
  if (!does.length) return null;
  const kinds = wordsOf(`${f.p.rowsAre} ${f.p.rowIs}`).filter((w) => !w.small),
    theirs = (rest: string) => wordsOf(rest.split(/\s+/).slice(0, 6).join(" ")).some((x) => kinds.some((k) => same(x, k)));
  const B = /\bthan\b/i.test(s) ? c.ents.filter((e) => e.of === "row" && e.at > s.search(/\bthan\b/i)).flatMap((e) => e.ks) : [],
    set = every(f).filter((i) => !B.includes(i)),
    read = set.filter((i) => does.some((d) => d.is(i) !== null)).length;
  let want: number | undefined,
    how = "",
    whole = 0;
  const of = new RegExp(`\\b(${SOME})\\s+(?:out\\s+)?of\\s+(?:the\\s+|our\\s+|all\\s+|its\\s+)?(${SOME})\\b(?!\\s*[%.\\d])`, "i").exec(s);
  if (of) {
    whole = num(of[2]) ?? 0;
    if (whole !== N && whole !== read && whole !== set.length) return null;
    want = num(of[1]);
    how = of[0];
  } else {
    const all = new RegExp(`\\b(?:all|every one of|each of|both)(?:\\s+(?:the|our|of the))?(?:\\s+(${SOME}))?\\b`, "i").exec(s),
      ev = /\b(?:every|each)\s+([a-z-]+)/i.exec(s),
      no = /\b(?:no|none of(?: the)?|not one)\s+([a-z-]+)/i.exec(s),
      few = new RegExp(`\\b(${SOME})\\s+((?:[a-z-]+\\s+){0,3}[a-z-]+)`, "gi"),
      body = FOLK.test(`${f.p.rowIs} ${f.p.rowsAre}`)
        ? /\b(?:(everyone|everybody|each of them|they all|all of them)|(?:nobody|no one|no-one|none of them))\b(?! else)/i.exec(s)
        : null;
    if (
      all &&
      (all[1]
        ? theirs(s.slice(all.index + all[0].length)) || [N, read, set.length].includes(num(all[1])!)
        : /both/i.test(all[0])
          ? N === 2 && !c.pts.length
          : theirs(s.slice(all.index + all[0].length)))
    ) {
      want = all[1] ? num(all[1]) : read;
      whole = want ?? 0;
      how = all[0];
    } else if (ev && theirs(ev[1]!) && !HELD.test(s.slice(0, ev.index))) {
      const out = BARRED(q);
      if (out.length) {
        const ok = does.some((d) => out.every((i) => d.is(i) !== true) && set.every((i) => out.includes(i) || d.is(i) !== false));
        return ok ? null : `${named(f, out)} ${isnt(out)} the only one`;
      }
      want = read;
      whole = read;
      how = ev[0];
    } else if (no && theirs(no[1]!)) {
      want = 0;
      how = no[0];
    } else if (body) {
      want = whole = body[1] ? read : 0;
      how = body[0];
    } else
      for (const x of s.matchAll(few)) {
        const n = num(x[1]);
        if (
          n === undefined ||
          n > N ||
          !theirs(x[2]!) ||
          /\b(?:over|under|after|for|by|in|about|first|last|than|at|with|of|the|these|those|our)\s+$/i.test(s.slice(0, x.index)) ||
          /[\d.,%£]$/.test(s.slice(0, x.index).trimEnd())
        )
          continue;
        want = n;
        how = x[0];
        break;
      }
  }
  const bare1 =
    want === undefined ? new RegExp(`^\\s*,?\\s*(?:and|but|while)?\\s*(${SOME})\\s+$`, "i").exec(s.slice(0, q.d.find((x) => x.verb)?.at ?? 0)) : null;
  if (bare1) {
    want = num(bare1[1]);
    how = bare1[0];
  }
  if (want === undefined) return null;
  const cut = s.indexOf(how) + how.length;
  if (NOT.test(s.slice(cut)) || negated(c, s.indexOf(how))) return null;
  if (q.own && !B.length && c.rows.length < N && !(c.rows.length > 1 && want === c.rows.length)) return null;
  const known = set.filter((i) => does.some((d) => d.is(i) !== null)),
    over = whole && whole === known.length ? known : set,
    inside = c.rows.length > 1 && !B.length && want === c.rows.length ? c.rows : over;
  const fits = does.map((d) => {
    const v = inside.map(d.is),
      a = v.filter((x) => x === true).length,
      z = d.loose ? inside.map(d.loose).filter((x) => x === true).length : a,
      gaps = v.filter((x) => x === null).length;
    return want! >= Math.min(a, z) && want! <= Math.max(a, z) + gaps;
  });
  if (fits.some(Boolean)) return null;
  const d = does[0]!;
  return `"${how.trim()}", and ${inside.map(d.is).filter((x) => x === true).length} of ${inside.length} ${d.say}`;
}

/** "Maths 1 went over the 1,500 ppm guideline", "The 36 bus only missed its timetable on school days". */
function sideOf(q: Asked): string | null {
  const { f, c, rows } = q;
  if (
    f.limit === undefined ||
    NOT.test(c.s) ||
    !rows.length ||
    rows.length > 3 ||
    (rows.length >= f.rows.length && f.rows.length > 1) ||
    (!q.own &&
      q.on.i === undefined &&
      !(
        f.rows.length === 1 &&
        c.pts.length &&
        !q.lone &&
        !/\b(?:third|half|quarter|most|many|few(?:er)?|some|several)\b|\d\s+(?:out\s+)?of\s|\d\s?%/i.test(c.s)
      ))
  )
    return null;
  const does = doing(q).filter((d) => /^(?:over|under) /.test(d.say));
  if (does.length !== 1) return null;
  const d = does[0]!;
  if (rows.every((i) => none([d.is(i), d.loose ? d.loose(i) : null]))) return `${named(f, rows)} ${isnt(rows)} ${d.say}`;
  const was =
    d.at && rows.length === 1 && c.pts.length === 1 && f.shape === "lines" && /\bfirst\b/i.test(c.s)
      ? f.pts.findIndex((_, j) => j < c.pts[0]! && d.at!(rows[0]!, j) === true)
      : -1;
  if (was >= 0) return `it was ${d.say} by ${f.pts[was]}`;
  if (ONLY.test(c.s) && every(f).some((i) => !rows.includes(i) && d.is(i) === true)) return `another is ${d.say} as well`;
  return null;
}
/** "Only just" is about how far, and "only" about who. */
const ONLY = /\bonly\b(?!\s+(?:just|barely|slightly|about|narrowly|partly|a (?:little|bit|few)))/i;
/** "Only vinegar did better than water", "The only one to slip": the others mustn't have. */
function apart(q: Asked): string | null {
  const { f, c, on } = q,
    t = ONLY.exec(c.s);
  if (!t || f.shape === "cloud" || f.shape === "shares") return null;
  const next = c.ents.find((e) => e.of === "row" && e.at >= t.index && e.at - t.index < 12),
    also = next
      ? c.ents
          .filter((e) => e.of === "row" && e.at >= next.end)
          .reduce<Ent[]>((l, e) => {
            const last = l.at(-1) ?? next;
            return /^\s*(?:,|and|,\s*and|&)\s*(?:the\s+)?$/i.test(c.s.slice(last.end, e.at)) ? [...l, e] : l;
          }, [])
      : [],
    S = (next && [...new Set([...next.ks, ...also.flatMap((e) => e.ks)])]) ?? (on.i !== undefined && /\bthe only one\b/i.test(c.s) ? [on.i] : null);
  if (!S || S.length >= f.rows.length || negated(c, t.index)) return null;
  const does = doing(q);
  if (!does.length) return null;
  const bad = does.map((d) => {
    const mine = S.map(d.is),
      rest = every(f)
        .filter((i) => !S.includes(i))
        .map(d.is);
    return mine.includes(null) ? null : mine.every(Boolean) && !rest.some((x) => x === true);
  });
  return none(bad) ? `it isn't only ${named(f, S)}` : null;
}

/** "Caffeine slowed the heart at every dose": every dose against none of it. */
function treated(q: Asked): string | null {
  const { f, c, d } = q,
    x = d.find((z) => z.verb && !z.got);
  if (
    !x ||
    q.own ||
    f.shape !== "dots" ||
    f.sense ||
    negated(c, x.at) ||
    d.some((z) => z.way !== x.way) ||
    /\b(?:than|but|except|until|only)\b/i.test(c.s)
  )
    return null;
  const base = f.rows.findIndex((r, i) => (f.steps ? f.steps[i] === 0 : /^(?:no|none|zero|without|control|plain|untreated|nothing)\b/i.test(r))),
    v = col(f, 0),
    b = v[base];
  if (b === null || b === undefined) return null;
  // What it acts on is what was measured: "the heart", "typing".
  if (!wordsOf(c.s.slice(x.end).split(/\s+/).slice(0, 4).join(" ")).some((w) => !w.small && f.known.some((k) => same(k, w)))) return null;
  const rest = v.filter((z, i): z is number => i !== base && z !== null);
  return rest.length && rest.every((z) => Math.sign(z - b) === -x.way) ? `none of them is ${x.way > 0 ? "above" : "below"} ${f.rows[base]}` : null;
}
const SAME_AS =
  /\b(?:made (?:no|little|hardly any) (?:real |much |clear )?difference|(?<!\b(?:did|do|does|at|in|on|of|by|for|from|with|is|was)\s)(?:(about|much|nearly|almost|roughly) )?the same(?=\s*(?:$|[.,;]|(?:for|in|on|at|with|as|after|by|before|whether|across|when)\b))|(?:did(?:n't| not)|has(?:n't| not)|have(?:n't| not)) (?:chang|mov|differ)ed?|(?:barely|hardly) (?:moved|changed)|was unchanged|were unchanged)\b/i;
/** "Watering made no difference in sand", "Both groups scored the same": the two are close, or it isn't so. */
function level(q: Asked): string | null {
  const { f, c, rows, own } = q,
    t = SAME_AS.exec(c.s);
  if (
    !t ||
    negated(c, t.index) ||
    f.shape === "cloud" ||
    q.d.length ||
    (q.lone && !own && !/\bdifference\b/i.test(t[0])) ||
    /\b(?:some|most|many|nearly all|almost all|apart from|except)\b/i.test(c.s.slice(0, t.index))
  )
    return null;
  const exact = /\bthe same$/i.test(t[0]) && !t[1],
    most = exact ? 0.1 : 0.25,
    far = (a?: number | null, b?: number | null) =>
      a === null || b === null || a === undefined || b === undefined || (f.shape !== "shares" && (a <= 0 || b <= 0))
        ? null
        : f.shape === "shares"
          ? Math.abs(a - b) <= 100 * most * 0.6
          : Math.abs(a - b) / Math.max(a, b) <= most;
  // A pair is held against itself, a line from its first to its last, and two single numbers against each other.
  if (f.shape === "pairs") {
    const S = own ? rows : every(f);
    if (own ? none(S.map((i) => far(f.V[i]![0], f.V[i]![1]))) : S.every((i) => far(f.V[i]![0], f.V[i]![1]) === false))
      return `${own ? named(f, S) : "they"} went from ${f.p.rows[S[0]!]!.cells[0]!.text} to ${f.p.rows[S[0]!]!.cells[1]!.text}`;
    return null;
  }
  if (f.shape === "lines")
    return own && !c.pts.length && rows.length === 1 && far(f.V[rows[0]!]![0], f.V[rows[0]!]!.at(-1)) === false && isEnd(f.V[rows[0]!]!, 0, 0)
      ? `${f.rows[rows[0]!]} went from ${f.p.rows[rows[0]!]!.cells[0]!.text} to ${f.p.rows[rows[0]!]!.cells.at(-1)!.text}`
      : null;
  const S = c.rows.length === 2 ? c.rows : f.rows.length === 2 ? [0, 1] : [];
  return S.length === 2 && far(f.V[S[0]!]![0], f.V[S[1]!]![0]) === false
    ? `${named(f, S)} are ${f.p.rows[S[0]!]!.cells[0]!.text} and ${f.p.rows[S[1]!]!.cells[0]!.text}`
    : null;
}

/** "Visits rose from September to February", "Takings fell on every day", "The candle gained 136 g". */
function moved(q: Asked): string | null {
  const { f, c, d, rows, own } = q,
    w = d.filter((x) => x.verb);
  if (!w.length || w.some((x) => negated(c, x.at)) || (/\bthan\b/i.test(c.s) && !/\bthan (?:half|a |one|two|three|doubl|twice|\d)/i.test(c.s)))
    return null;
  const x = w[0]!;
  if (
    !own &&
    new RegExp(`\\b(?:${SOME}|some|most|many|several|few|others?|rest|either|neither|none)\\b`, "i").test(c.s.slice(0, x.at)) &&
    q.on.i === undefined
  )
    return null;
  const S = own ? about(q, x.at, x.end) : rows.length && (q.k > 0 || q.on.i !== undefined || f.rows.length === 1) ? rows : every(f),
    all = S.length === f.rows.length && f.rows.length > 1;
  // Beside a point, a few words about something else: "Someone dropped a bowl".
  const said = wordsOf(c.s.slice(0, x.at)).filter((z) => !z.small && z.n === undefined);
  if (q.on.i !== undefined && said.length > 0 && !own && !said.some((z) => f.known.some((o) => same(o, z)))) return null;
  if (unknownWay(q)) return null;
  const itself = f.rows.length === 1 && w.some((z) => f.stems.some((o) => new RegExp(`\\b${o}`, "i").test(`${z.word} ${c.s.slice(z.end)}`)));
  const onIt = wordsOf(c.s.slice(x.end).split(/[,;]/)[0]!)
    .slice(0, 3)
    .some((z) => !z.small && z.n === undefined && wordsOf(f.p.measure).some((o) => !o.small && same(o, z)));
  if (
    /\b(?:together|combined|in all|in total)\b/i.test(c.s) ||
    (!itself && !(onIt && own) && (q.lone || (!own && said.length > 0 && !said.some((z) => f.subj.some((o) => same(o, z))))))
  )
    return null;
  // Rows that are themselves in order, like ages: what "gained" may run down them.
  if (wide(f) > 1 && f.steps && !own && all) return null;
  // "Jumps between R5 and R6", "climbs from R2 to R5": from one of them to the next.
  // "Got lighter as glass went up": what went up is the scale along the bottom.
  const scale = /\b(?:as|when|while|with|once)\s+((?:[a-z]+\s+){1,4})$/i.exec(c.s.slice(0, x.at));
  if (scale && !HELD.test(scale[0]) && !wordsOf(scale[1]!).some((z) => !z.small && f.subj.some((o) => same(o, z)))) return null;
  const two = c.ents.filter((e) => e.of === "row" && e.at >= x.end);
  if (two.length && !c.ents.some((e) => e.of === "row" && e.end <= x.at) && /\bby\s+(?:the\s+)?$/i.test(c.s.slice(x.end, two[0]!.at))) return null;
  if (two.length > 1 && /\b(?:between|from)\b/i.test(c.s.slice(x.end, two[0]!.at)) && /\b(?:and|to)\b/i.test(c.s.slice(two[0]!.end, two[1]!.at))) {
    const A = two[0]!.ks,
      B = two[1]!.ks,
      win = (j: number) => {
        const a = mean(A.map((i) => f.V[i]![j])),
          b = mean(B.map((i) => f.V[i]![j]));
        return a === null || b === null ? null : Math.sign(b - a) === x.way;
      };
    return none(f.V[0]!.map((_, j) => win(j))) ? `${named(f, A)} to ${named(f, B)} goes the other way` : null;
  }
  if (wide(f) > 1) {
    if (
      f.shape === "cloud" ||
      new Set(w.map((z) => z.way)).size > 1 ||
      (/\b(?:sharply|slightly)?\s*(?:then|before|again)\b/i.test(c.s) && w.length > 1)
    )
      return null;
    const way = x.way,
      span = spanOf(q),
      says: (boolean | null)[] = [],
      step = (i: number, a: number, b: number) => {
        const z = change(f, i, a, b);
        return z === null ? null : Math.sign(z) === way;
      };
    // "Fell back" after a peak goes from the top.
    if ((/^\s*,?\s*(?:and |but |then |and then |before )/i.test(c.s) && q.k > 0) || /\bback\b/i.test(c.s))
      for (const i of S) {
        const v = f.V[i]!;
        for (let a = 1; a < v.length - 1; a++) says.push(step(i, a, v.length - 1));
      }
    // "Jumps back up at site 5", and no place here is called that: some step went that way.
    if (
      f.shape === "lines" &&
      !c.pts.length &&
      !alongWay(f, c.s) &&
      /\b(?:at|in|by|from|after|before|between|around|near|next to|past|beyond|during)\s+(?:the\s+)?[a-z]/i.test(c.s.slice(x.end))
    )
      for (const i of S) for (let a = 1; a < f.V[i]!.length; a++) says.push(step(i, a - 1, a));
    // "Every year", "each month": no step the other way.
    const each =
      f.shape === "lines" &&
      (/\b(?:every|each)\s+(?:single\s+)?([a-z]+)/i.exec(c.s) ?? /\b(?:steadily|throughout|always|constantly|without a break)\b/i.exec(c.s));
    if (
      each &&
      (!each[1] || timeWord(f, each[1])) &&
      !/\b(?:after|since|from|until|apart from|except|but)\b/i.test(c.s.slice(each.index).replace(alongWay(f, c.s) ? /\bfrom\b/i : /$^/, ""))
    ) {
      const bad = S.filter((i) => {
        const v = f.V[i]!.filter((z): z is number => z !== null);
        return v.some((z, k) => k > 0 && Math.sign(z - v[k - 1]!) === -way);
      });
      if (bad.length && (own || !all || bad.length > S.length / 2)) return `${named(f, bad)} went the other way at least once`;
    }
    if (f.shape === "pairs" && all && /\b(?:every|each|all|both)\b/i.test(c.s)) return null;
    for (const [a, b] of span) {
      for (const i of S) says.push(step(i, a, b));
      const m = mean(S.map((i) => f.V[i]![a])),
        n = mean(S.map((i) => f.V[i]![b]));
      says.push(m === null || n === null ? null : Math.sign(n - m) === way);
    }
    if (none(says)) return `${all ? "they" : named(f, S)} went the other way`;
    // All of them are meant where none is named: half of them have to go that way, or their average.
    if (all && f.shape === "pairs" && !own) {
      const n = S.map((i) => step(i, 0, 1)).filter((z): z is boolean => z !== null),
        m = mean(S.map((i) => f.V[i]![0])),
        e = mean(S.map((i) => f.V[i]![1]));
      if (n.filter(Boolean).length < n.length / 2 && m !== null && e !== null && Math.sign(e - m) !== way) return "most of them went the other way";
    }
    return null;
  }
  // One number each: its own sign, or how it stands against the rest.
  if ((!own && q.on.i === undefined) || S.length >= f.rows.length || new Set(w.map((z) => z.way)).size > 1) return null;
  if (f.signed) {
    const v = S.map((i) => f.V[i]![0]).filter((z): z is number => z !== null && z !== undefined);
    return v.length && v.every((z) => Math.sign(z) === -x.way) ? `${named(f, S)} went the other way` : null;
  }
  // One number each can't say what a thing itself gained. "Talk radio slowed typing" is what it did to the rest.
  if (
    !/^\s+(?:the |our |their |its |my )?[a-z]/i.test(c.s.slice(x.end)) ||
    /^\s+(?:by|to|from|in|on|at|over|after|before|during|when|with|and|but|as|every|each|again|back|more|less|further|again)\b/i.test(
      c.s.slice(x.end),
    )
  )
    return null;
  const v = mean(S.map((i) => f.V[i]![0])),
    rest = f.V.map((r) => r[0] ?? null).filter((z, k): z is number => !S.includes(k) && z !== null);
  if (v === null || !rest.length) return null;
  return none([Math.sign(v - mean(rest)!) === x.way, ...rest.map((z) => Math.sign(v - z) === x.way)]) ? `${named(f, S)} went the other way` : null;
}
/** "From west to east" on a scale that starts "from the west end": 1 with it, -1 against it, 0 when it doesn't say. */
function alongWay(f: Field, s: string): 1 | -1 | 0 {
  const x = /\bfrom\s+(?:the\s+)?([a-z]+)\b[^,;]*?\bto\s+(?:the\s+)?([a-z]+)/i.exec(s),
    t = /\bfrom\s+(?:the\s+)?([a-z]+)/i.exec(f.p.acrossName ?? "");
  if (!x || !t) return 0;
  const [a, b] = [x[1]!, x[2]!].map((w) => w.toLowerCase().replace(/ern$/, "")),
    k = t[1]!.toLowerCase().replace(/ern$/, "");
  return a === k ? 1 : b === k ? -1 : 0;
}
/** The words say from where to where, and it is neither on the graph nor on its scale. */
const unknownWay = (q: Asked): boolean =>
  q.f.shape === "lines" &&
  !q.c.ents.some((e) => e.of === "pt") &&
  /\bfrom\s+(?:the\s+)?[a-z]+\b[^,;]*?\bto\s+(?:the\s+)?[a-z]+/i.test(q.c.s) &&
  !alongWay(q.f, q.c.s);
const timeWord = (f: Field, w: string): boolean =>
  /^(?:year|month|week|day|term|time|step|season|quarter|round|race|visit|session|hour|stage|half|summer|winter|census|directory|reading|extra|added|site|stop|station|point|place|step|size)s?$/i.test(
    w,
  ) || meets(wordsOf(f.p.acrossName ?? ""), w);
/** From where to where: the two places named, up to the one that is, or from first to last. */
function spanOf({ f, c, on, own }: Asked): [number, number][] {
  const n = wide(f),
    to = c.ents.some((e) => e.of === "pt") ? 0 : alongWay(f, c.s);
  if (f.shape === "pairs") return [[0, 1]];
  if (to < 0) return [[n - 1, 0]];
  const l = c.ents.filter((e) => e.of === "pt"),
    k = l.flatMap((e) => e.ks);
  if (l.length > 1) {
    const a = l[0]!.ks,
      b = l[1]!.ks,
      out: [number, number][] = a.flatMap((x) => b.flatMap((y): [number, number][] => (x === y ? [] : [[Math.min(x, y), Math.max(x, y)]])));
    return out.length ? out : [[0, n - 1]];
  }
  if (k.length) {
    const e = l[0]!,
      by = c.s.slice(0, e.at);
    return /\b(?:from|since|after)\s+(?:the\s+)?$/i.test(by)
      ? [[Math.min(...k), n - 1], ...(Math.min(...k) > 0 ? [[Math.min(...k) - 1, Math.min(...k)] as [number, number]] : [])]
      : [
          ...k.flatMap((p): [number, number][] =>
            p > 0
              ? [
                  [p - 1, p],
                  [0, p],
                ]
              : [
                  [0, n - 1],
                  [0, 1],
                ],
          ),
        ];
  }
  return on.j !== undefined && !own && on.j > 0
    ? [
        [0, on.j],
        [on.j - 1, on.j],
        [0, n - 1],
      ]
    : [[0, n - 1], ...(on.j === 0 ? [[0, 1] as [number, number]] : [])];
}
/** "Talk radio slowed typing and music didn't": the one that did must have gone further that way. */
function unlike(q: Asked, before: Asked[]): string | null {
  const { f, c } = q;
  if (
    !/\b(?:did(?:n't| not)|does(?:n't| not)|held (?:steady|up|firm)|stayed (?:the same|level|flat|put|steady)|barely (?:moved|changed)|hardly (?:moved|changed))\b/i.test(
      c.s,
    ) ||
    !c.rows.length
  )
    return null;
  const was = [...before].reverse().find((b) => b.own && b.d.some((x) => x.verb));
  if (!was || was.rows.some((i) => c.rows.includes(i)) || negated(was.c, was.d.find((x) => x.verb)!.at)) return null;
  const way = was.d.find((x) => x.verb)!.way,
    D = (l: number[]) => mean(l.map((i) => (wide(f) > 1 ? change(f, i) : f.V[i]![0]))),
    a = D(was.c.rows),
    b = D(c.rows);
  return a !== null && b !== null && way * (a - b) < 0 ? `${named(f, c.rows)} did so more than ${named(f, was.c.rows)}` : null;
}

const FOLD: [RegExp, number][] = [
  [/\bhalv(?:ed|es)\b|\bby half\b|\bhalf (?:as|the)\b/i, 0.5],
  [/\bdoubl(?:ed|es)\b|\btwice (?:as|the)\b|\btwo times\b|\bdouble the\b/i, 2],
  [/\btrebl(?:ed|es)\b|\btripl(?:ed|es)\b|\bthree times\b/i, 3],
  [/\bquadrupled\b|\bfour times\b/i, 4],
  [/\bfive times\b/i, 5],
  [/\bsix times\b/i, 6],
  [/\bten times\b/i, 10],
];
const PART: [RegExp, number, number][] = [
  [/\bthree quarters\b/i, 75, 7],
  [/\btwo thirds\b/i, 66.7, 6],
  [/\bhalf\b/i, 50, 5],
  [/\ba third\b|\bone third\b/i, 33.3, 5],
  [/\ba quarter\b|\bone quarter\b/i, 25, 5],
  [/\ba fifth\b/i, 20, 4],
  [/\ba tenth\b/i, 10, 3],
];
/** "Membership doubled", "warmed twice as much as copper", "Two in three people aged 18 to 34". */
function times(q: Asked): string | null {
  const { f, c, rows, own, on } = q,
    s = c.s;
  if (f.shape === "shares") {
    const i = c.rows.length === 1 ? c.rows[0]! : !own && rows.length === 1 && (on.i !== undefined || q.k > 0) ? rows[0]! : -1,
      v = i < 0 ? null : f.V[i]![0];
    if (v === null || v === undefined) return null;
    const inM = new RegExp(
        `(?<![\\d.,])(${SOME})\\s+(?:in|out of|of)\\s+(?:every\\s+|the\\s+|their\\s+|its\\s+)?(${SOME})(?![\\d.,]*\\d)\\b`,
        "i",
      ).exec(s),
      a = num(inM?.[1]),
      b = num(inM?.[2]);
    // "Three of six found it", when five did. "Twelve of 18 were refused" may count the others.
    if (a !== undefined && b !== undefined && b > 1 && b === f.P![i]![1]) {
      const part = f.P![i]![0];
      return part !== null && part !== undefined && a !== part && (a !== b - part || f.P!.some((r, k) => k !== i && r[1] === b && r[0] === a))
        ? `${f.rows[i]} is ${part} of ${b}`
        : null;
    }
    const most = /\bmost of (?:the|its|their|all)\s+([a-z-]+(?:\s+[a-z-]+)?)/i.exec(s);
    if (most && !NOT.test(s) && meets(f.known, most[1]!) && v < 49.5) return `${f.rows[i]} is ${v.toFixed(0)}%, not most`;
    if (a !== undefined && b !== undefined && b > 1 && b < 11 && a < b && b !== f.P![i]![1]) {
      const w = (100 * a) / b;
      return Math.abs(v - w) > (NOT.test(s) || /\babout|\bnearly|\baround/i.test(s) ? 12 : 8)
        ? `${f.rows[i]} is ${v.toFixed(0)}%, and "${inM![0]}" is ${w.toFixed(0)}%`
        : null;
    }
    const part = PART.map(([re, x, tol]) => ({ at: re.exec(s), x, tol })).find((x) => x.at);
    if (part && !/\b(?:as|the (?:share|rate|number)|times)\b/i.test(s.slice(part.at!.index))) {
      const by = s.slice(0, part.at!.index),
        more = /\b(?:more than|over|above|at least|well over|just over)\s+$/i.test(by),
        less = /\b(?:less than|fewer than|under|below|just under|nearly|almost|not)\s+$/i.test(by);
      return (more ? v <= part.x - 0.5 || v > part.x + 30 : less ? v >= part.x + 0.5 : Math.abs(v - part.x) > part.tol)
        ? `${f.rows[i]} is ${v.toFixed(0)}%`
        : null;
    }
    return /^\s*(?:only\s+)?most\s+(?!of all|often)/i.test(s) && v < 49.5 ? `${f.rows[i]} is ${v.toFixed(0)}%, not most` : null;
  }
  const t = FOLD.map(([re, x]) => ({ at: re.exec(s), x })).find((x) => x.at);
  if (!t || f.shape === "cloud" || f.signed) return null;
  const at = t.at!.index,
    end = at + t.at![0].length,
    after = s.slice(end),
    says: (boolean | null)[] = [],
    turn = /^(?:halv|doubl(?:ed|es)|trebl|tripl|quadr|by half)/i.test(t.at![0]);
  if (NOT.test(s.slice(0, at).replace(/\b(?:nearly|almost)\s*$/i, ""))) return null;
  // "Passed the limit three times", "twice the 0.66 s at 1 kHz", "half the job": how often, or of something else.
  const noun = nounAt(` ${after.replace(/^\s*(?:as|the)?\s*/i, "")}`, 0);
  if (
    /^\s*(?:as\s+|the\s+)?[£$]?\d/.test(after) ||
    (noun && /^(?:mean|average|total|time|rate|price|way|job|work|battle|story)$/i.test(noun) && /\bthe$/i.test(t.at![0])) ||
    (/\btimes$/i.test(t.at![0]) && !/^\s+(?:as|the|more|less|faster|slower|bigger|smaller|higher|lower|longer|[a-z]+er)\b/i.test(after)) ||
    (/\b(?:as|the)$/i.test(t.at![0]) &&
      noun &&
      !meets(f.known, noun) &&
      (!own || meets(f.others, noun)) &&
      !/^(?:much|many|long|far|fast|high|big|well|hot|warm|likely|often|tall|heavy|strong|good|size|number|rate|amount)$/i.test(noun)) ||
    (LINE.test(after) && f.limit === undefined)
  )
    return null;
  const fit = (a: number | null | undefined, b: number | null | undefined) => {
    if (a === null || b === null || a === undefined || b === undefined || a <= 0 || b <= 0) return null;
    const up = !turn && /\b(?:less|fewer|lower|smaller|shorter|cheaper|faster|quicker|cooler|quieter|lighter)\b/i.test(after) ? null : t.x > 1; // Less than half is a bigger gap than half, and "more than halved" is too.
    const by = t.x < 1 && !turn ? /\b(less than|fewer than|under|below|more than|over)\s*$/i.exec(s.slice(0, at)) : null;
    return (
      (by ? (/^(?:more|over)/i.test(by[1]!) ? b / a > 0.498 && b / a < 0.8 : b / a < 0.502 && b / a > 0.2) : timesFit(s, at, t.x, b / a)) &&
      (up === null || (up ? b > a : b < a))
    );
  };
  if (LINE.test(after) && f.limit !== undefined) {
    const S = own ? c.rows : rows;
    for (const i of S) for (const v of f.V[i]!) says.push(fit(f.limit, v));
    return none(says) ? `${named(f, S)} isn't "${t.at![0]}" ${f.limit}` : null;
  }
  const A = c.ents.filter((e) => e.of === "row" && e.end <= at).at(-1)?.ks ?? [],
    B = c.ents.filter((e) => e.of === "row" && e.at >= end)[0]?.ks ?? [],
    X = c.ents.filter((e) => e.of === "pt"),
    cols = c.pts.length ? c.pts : f.V[0]!.map((_, j) => j),
    over = (S: number[], j: number) => mean(S.map((i) => f.V[i]![j]));
  // "Twice as many girls as boys": two places, in the row that is meant.
  if (!turn && X.length && wide(f) > 1) {
    const inn = X.filter((e) => e.at >= end),
      a = inn.length > 1 ? inn[0]!.ks : (X.filter((e) => e.end <= at).at(-1)?.ks ?? (on.j !== undefined ? [on.j] : undefined)),
      b = inn.at(-1)?.ks;
    if (a && b && !a.some((j) => b.includes(j))) {
      const S = own ? c.rows : rows.length ? rows : every(f);
      for (const i of S) says.push(fit(mean(b.map((j) => f.V[i]![j])), mean(a.map((j) => f.V[i]![j]))));
      says.push(fit(mean(S.flatMap((i) => b.map((j) => f.V[i]![j]))), mean(S.flatMap((i) => a.map((j) => f.V[i]![j])))));
      return none(says) ? `"${t.at![0]}", and it isn't` : null;
    }
  }
  if (!turn && A.length && (B.length || A.length < f.rows.length)) {
    const rest = B.length ? B : every(f).filter((i) => !A.includes(i));
    if (A.some((i) => rest.includes(i)) || (!/\b(?:as|the)$/i.test(t.at![0]) && !/^\s*(?:as|the|more|less|[a-z]+er)\b/i.test(after))) return null;
    for (const j of cols) {
      says.push(fit(over(rest, j), over(A, j)));
      if (B.length > 1 || !B.length) for (const b of rest) says.push(fit(f.V[b]![j], over(A, j)));
    }
    says.push(fit(mean(cols.map((j) => over(rest, j))), mean(cols.map((j) => over(A, j)))));
    if (wide(f) > 1) {
      const d = (S: number[]) => {
        const x = mean(S.map((i) => change(f, i)));
        return x === null ? null : Math.abs(x);
      };
      says.push(fit(d(rest), d(A)));
      // "Beans grew three times as tall": as tall as they were, or as tall as the peas. Nobody can tell, so either will do.
      if (!B.length && !REST.test(after))
        for (const i of A)
          says.push(
            fit(
              f.V[i]!.find((v) => v !== null),
              f.V[i]!.filter((v) => v !== null).at(-1),
            ),
          );
    }
    return none(says) ? `${named(f, A)} ${isnt(A)} "${t.at![0]}" ${B.length ? named(f, B) : "the rest"}` : null;
  }
  if (wide(f) < 2) {
    if (!turn || (A.length !== 1 && on.i === undefined)) return null;
    const i = A[0] ?? on.i!;
    for (const k of every(f)) if (k !== i) says.push(fit(f.V[k]![0], f.V[i]![0]));
    return none(says) ? `${f.rows[i]} isn't "${t.at![0]}" any of the others` : null;
  }
  // "Doubled with each 10 °C": the same number of times at every step, on the whole.
  const each = turn && f.shape === "lines" ? /\b(?:every|each)\b(?:\s+(?:extra\s+|further\s+)?(\d+(?:\.\d+)?))?/i.exec(s) : null,
    ats = f.p.across.map((x) => x.at);
  if (each) {
    const S1 = own ? c.rows : f.rows.length === 1 ? [0] : [];
    if (S1.length !== 1 || (each[1] && ats.some((x) => x === undefined))) return null;
    const v = f.V[S1[0]!]!,
      k = v.map((x, j) => (x !== null && x > 0 ? j : -1)).filter((j) => j >= 0),
      a = k[0],
      b = k.at(-1);
    if (a === undefined || b === undefined || a === b) return null;
    const steps = each[1] ? (ats[b]! - ats[a]!) / Number(each[1]) : b - a;
    return steps && !timesFit(s, at, t.x, (v[b]! / v[a]!) ** (1 / Math.abs(steps))) ? `it didn't go "${t.at![0]}" at each step` : null;
  }
  if ((/\b(?:as|the)$/i.test(t.at![0]) && !turn) || /\b(?:every|each)\b/i.test(s)) return null;
  const S = own ? about(q, at, end) : rows.length && (q.k > 0 || on.i !== undefined || f.rows.length === 1) ? rows : every(f),
    span = f.shape === "pairs" ? ([[0, 1]] as [number, number][]) : [...spanOf(q), ...c.pts.map((p) => [0, p] as [number, number])];
  for (const [a, b] of span) {
    for (const i of S) says.push(fit(f.V[i]![a], f.V[i]![b]));
    says.push(fit(over(S, a), over(S, b)));
  }
  if (!c.pts.length && f.shape === "lines")
    for (const i of S) {
      const v = f.V[i]!.filter((x): x is number => x !== null && x > 0);
      says.push(
        v.length > 1 ? timesFit(s, at, t.x, Math.max(...v) / Math.min(...v)) && (!turn || Math.sign(v.at(-1)! - v[0]!) === (t.x > 1 ? 1 : -1)) : null,
      );
    }
  return none(says) ? `"${t.at![0]}", and ${S.length === 1 ? f.rows[S[0]!] : "they"} didn't` : null;
}

/** "Tarrowgate overtook Hobbin from FY2023". */
function passed({ f, c }: Asked): string | null {
  const t = /\b(?:overtook|overtakes?|passed|went past|pulled ahead of|moved ahead of|caught)\b/i.exec(c.s);
  if (!t || f.shape !== "lines" || NOT.test(c.s)) return null;
  const A = c.ents.filter((e) => e.of === "row" && e.end <= t.index).flatMap((e) => e.ks),
    B = c.ents.filter((e) => e.of === "row" && e.at >= t.index).flatMap((e) => e.ks);
  if (A.length !== 1 || B.length !== 1) return null;
  const a = f.V[A[0]!]!,
    b = f.V[B[0]!]!,
    ahead = a.map((x, j) => (x === null || b[j] === null || b[j] === undefined ? null : Math.sign(x - b[j]!))),
    cross = ahead.flatMap((s, j) => {
      const was = ahead
        .slice(0, j)
        .filter((x) => x !== null && x !== 0)
        .at(-1);
      return s && was && s !== was ? [{ j, way: s }] : [];
    }),
    low = f.good <= 0 && (f.sort === "time" || f.sort === "cost" || f.sort === "place");
  return cross.some((x) => (low || x.way > 0) && (!c.pts.length || c.pts.includes(x.j)))
    ? null
    : `${f.rows[A[0]!]} didn't pass ${f.rows[B[0]!]} there`;
}
/** "Power peaked at 60 degrees", "It won the last race", "back to normal five minutes later". */
function peak(q: Asked): string | null {
  const { f, c, rows } = q,
    P = c.pts.length ? c.pts : q.on.j !== undefined && !q.own ? [q.on.j] : [],
    S = rows.length ? rows : every(f);
  if (NOT.test(c.s) || f.shape === "cloud" || /\b(?:together|combined)\b/i.test(c.s)) return null;
  const won = f.sort === "place" ? /\b(?:won|came first|finished first|came top)\b/i.exec(c.s) : null;
  if (won && S.length === 1) {
    const v = (P.length ? P : f.V[0]!.map((_, j) => j)).map((j) => f.V[S[0]!]![j]).filter((x) => x !== null);
    return v.length && !v.includes(1) ? `${f.rows[S[0]!]} didn't come first there` : null;
  }
  if (!P.length || (f.shape !== "lines" && f.shape !== "pairs")) return null;
  const back = /\bback (?:to|where|at)\b.{0,12}\b(?:normal|start(?:ed)?|began|baseline|resting|before|usual)\b/i.exec(c.s);
  if (back) {
    const far = S.map((i) => {
      const v = f.V[i]!,
        l = v.filter((x): x is number => x !== null),
        a = v[0],
        b = v[P.at(-1)!];
      return a === null || a === undefined || b === null || b === undefined ? null : Math.abs(b - a) <= 0.12 * (Math.max(...l) - Math.min(...l) || 1);
    });
    return none(far) ? `it wasn't back at ${f.pts[P.at(-1)!]}` : null;
  }
  // "Roots stopped growing at 100 mg/l": it is at an end there, or level from there on.
  const halt = f.shape === "lines" && P.length === 1 ? /\b(?:stopped|ceased|levelled off|gave out|died out)\b/i.exec(c.s) : null;
  if (halt) {
    const j = P[0]!,
      fair = S.map((i) => {
        const v = f.V[i]!,
          l = v.filter((x): x is number => x !== null),
          far = 0.12 * (Math.max(...l) - Math.min(...l) || 1),
          a = v[j];
        return a === null || a === undefined ? null : isEnd(v, j, 0) || v.slice(j + 1).every((x) => x === null || Math.abs(x - a) <= far);
      });
    return none(fair) ? `it went on changing after ${f.pts[j]}` : null;
  }
  const t = /\b(?:peaked|(?<!\b(?:the|a|its|their|each|of|every|from|to|at)\s+)peaks?|topped out|bottomed out|hit (?:a|its) (?:high|low))\b/i.exec(
    c.s,
  );
  if (!t || P.length > 3) return null;
  const way = /bottom|low/i.test(t[0]) ? -1 : 1;
  return none(S.flatMap((i) => P.map((j) => isEnd(f.V[i]!, j, way)))) ? `it didn't peak at ${list(P.map((j) => f.pts[j]!))}` : null;
}

const sameUnit = (a?: string, b?: string): boolean => plainUnit(a) === plainUnit(b) || (/^(?:deg|°$)/i.test(a ?? "") && /°/.test(b ?? ""));
const plainUnit = (u?: string): string | undefined => (u ? (measured(`x, ${u}`).unit ?? u) : undefined);
/** Whose number it is: "Lavender drew the most bees, 27 in ten minutes", when 27 is borage's. */
function belongs(q: Asked): string | null {
  const { f, c, rows, own } = q,
    s = c.s,
    ranks =
      f.sort === "place"
        ? [...s.matchAll(/(?<![\d.])(\d{1,3})(?:st|nd|rd|th)\b/g)].map(
            (x): Written => ({ v: Number(x[1]), dp: 0, text: x[0], at: x.index, end: x.index + x[0].length }),
          )
        : [],
    nums = [...written(s).filter((w) => /\d/.test(w.text)), ...ranks].sort((a, b) => a.at - b.at);
  if (!nums.length || f.shape === "cloud") return null;
  const cells = f.p.rows.flatMap((r, i) => r.cells.flatMap((x, j) => (x ? [{ i, j, v: Math.abs(x.v), dp: x.dp }] : []))),
    is = (w: Written, x: { v: number; dp: number }) =>
      close(Math.abs(w.v), x.v) || (w.dp < x.dp && Math.abs(w.v) >= 10 && close(Math.abs(w.v), Number(x.v.toFixed(w.dp)))),
    taken = new Set<Ent>();
  const mixed = nums.some(
    (w) => w.unit && f.unit && !sameUnit(w.unit, f.unit) && !/^(?:s|min|minutes?|hours?|days?|weeks?|months?|years?|%)$/i.test(w.unit),
  );
  for (const [n, w] of nums.entries()) {
    if ((mixed && !w.unit) || (wide(f) > 1 && /\b(?:gap|difference|apart)\b/i.test(s))) continue;
    const thing = f.unit && !w.unit ? nounAt(s, w.end) : undefined;
    if (
      thing &&
      thing.length > 3 &&
      !meets(f.known, thing) &&
      !/^(?:more|less|fewer|higher|lower|each|every|when|then|while|only|just|against|compared|[a-z]+er)$/i.test(thing)
    )
      continue;
    const pct = f.shape === "shares" && w.unit === "%",
      mine = pct
        ? f.V.flatMap((r, i) => (r[0] !== null && r[0] !== undefined && Math.abs(r[0] - w.v) < 0.51 ? [{ i, j: 0 }] : []))
        : cells.filter((x) => is(w, x));
    if (
      !mine.length ||
      (f.limit !== undefined && close(w.v, f.limit)) ||
      (w.unit && f.unit && !pct && !sameUnit(w.unit, f.unit) && w.unit !== f.p.unit)
    )
      continue;
    const lo = n ? nums[n - 1]!.end : 0,
      hi = nums[n + 1]?.at ?? s.length,
      l = c.ents.filter((e) => !taken.has(e)),
      after = (of: "row" | "pt") =>
        l.find(
          (e) =>
            e.of === of &&
            e.at >= w.end &&
            e.at < hi &&
            (/^[^,;]{0,22}\b(?:for|in|on|at|by|with|from|before|after)\s+(?:the\s+)?$/i.test(s.slice(w.end, e.at)) ||
              (/^\s*$/.test(s.slice(w.end, e.at)) && LEADS.test(q.m.raw.slice(c.at + e.at)))) &&
            !/\b(?:than|as)\b/i.test(s.slice(w.end, e.at)),
        ),
      R = after("row"),
      P0 = after("pt"),
      P1 = P0 && l.find((e) => e.of === "pt" && e.at >= P0.end && e.at < hi && e.at - P0.end < 8),
      P = P0 && P1 ? { ...P0, ks: [...new Set([...P0.ks, ...P1.ks])] } : P0,
      pre = [...new Set(l.filter((e) => e.of === "row" && e.end <= w.at && e.end > lo).flatMap((e) => e.ks))];
    // A bare small number could be anything: "20 people", "6 weeks", "10 minutes".
    const unit = w.unit !== undefined && (sameUnit(w.unit, f.unit) || w.unit === f.p.unit),
      said =
        unit ||
        pct ||
        w.dp > 0 ||
        ranks.includes(w) ||
        Math.abs(w.v) >= 100 ||
        (/\b(?:at|to|from|scored|gained|averaged|only|just|with)\s*$/i.test(s.slice(0, w.at)) && !/^\s*[a-z]/i.test(s.slice(w.end))) ||
        (/^\s*,?\s*$/.test(s.slice(0, w.at)) &&
          !/^\s*(?:years?|weeks?|days?|months?|minutes?|hours?|people|pupils|students|dogs|participants)\b/i.test(s.slice(w.end)));
    if (!said) continue;
    const against =
        /\b(?:against|than|compared (?:with|to)|versus|vs\.?|instead of|not|rather than|from|and|or|(?:\d|out|half|third|quarters?|most|all|some|any|none|one|two|three|four|five|six|seven|eight|nine|ten) of(?: the)?)\s+(?:about |just |only )?$/i.test(
          s.slice(0, w.at),
        ) ||
        (n > 0 && /\bto\s+(?:about |just |only )?$/i.test(s.slice(0, w.at)) && /\bfrom\b/i.test(s.slice(0, nums[n - 1]!.at))),
      T =
        R?.ks ??
        (against || (/\b(?:both|respectively)\b/i.test(s) && pre.length < 2)
          ? null
          : pre.length
            ? pre
            : n === 0 && !own && q.met && rows.length
              ? rows
              : null);
    if (R) taken.add(R);
    if (P) taken.add(P);
    // "Tilly barked 128 seconds less": her own two are 128 apart, whoever else's reading was 128.
    if (
      T &&
      q.d.length &&
      wide(f) > 1 &&
      T.some((i) =>
        f.V[i]!.some(
          (a, x) =>
            a !== null && f.V[i]!.some((b, y) => y > x && b !== null && Math.abs(Math.abs(b - a) - Math.abs(w.v)) <= 0.5 * 10 ** -w.dp + 1e-9),
        ),
      )
    )
      continue;
    if (T && T.length < Math.max(3, f.rows.length) && !mine.some((x) => T.includes(x.i)))
      return `${w.text} is ${list([...new Set(mine.map((x) => f.rows[x.i]!))].slice(0, 3))}'s, not ${named(f, T)}'s`;
    if (P && wide(f) > 1 && P.ks.length < f.pts.length) {
      const who = T ?? (f.rows.length === 1 ? [0] : null),
        here = who ? mine.filter((x) => who.includes(x.i)) : mine;
      if (here.length && !here.some((x) => P.ks.includes(x.j)))
        return `${w.text} is the number for ${list([...new Set(here.map((x) => f.pts[x.j]!))].slice(0, 3))}, not ${list(P.ks.map((j) => f.pts[j]!))}`;
    }
  }
  // "Normal takings rose by 12.6%", when that is what all of them together rose by.
  if (wide(f) > 1 && f.unit !== "%" && !["shares", "cloud"].includes(f.shape) && rows.length === 1 && own && f.rows.length > 1)
    for (const w of nums) {
      if (w.unit !== "%" || !q.d.length) continue;
      const grew = (i: number) =>
          f.V[i]!.some(
            (a, x) =>
              a !== null &&
              a !== 0 &&
              f.V[i]!.some((b, y) => y > x && b !== null && Math.abs(Math.abs((100 * (b - a)) / a) - Math.abs(w.v)) <= 0.5 * 10 ** -w.dp + 1e-9),
          ),
        who = every(f).filter((i) => !rows.includes(i) && grew(i));
      if (!grew(rows[0]!) && who.length === 1) return `${w.text} is ${f.rows[who[0]!]}'s change, not ${f.rows[rows[0]!]}'s`;
    }
  // "Dropped from £79 to £52": the first comes first, and the way the word says.
  for (let n = 0; n + 1 < nums.length; n++) {
    const a = nums[n]!,
      b = nums[n + 1]!;
    if (
      wide(f) < 2 ||
      !/\bfrom\s+(?:about |just |only )?$/i.test(s.slice(0, a.at)) ||
      !/^[^.;]{0,34}\bto\s+(?:about |just |only )?$/i.test(s.slice(a.end, b.at)) ||
      close(a.v, b.v)
    )
      continue;
    const A = cells.filter((x) => is(a, x)),
      B = cells.filter((x) => is(b, x)),
      both = A.flatMap((x) => B.filter((y) => y.i === x.i && y.j !== x.j).map((y) => ({ i: x.i, up: y.j > x.j, a: x.j, b: y.j }))),
      pairs = both.filter((x) => !rows.length || rows.includes(x.i)),
      P = c.ents.filter((e) => e.of === "pt" && e.at >= b.end),
      when =
        P.length === 2 &&
        /\b(?:between|from)\s+(?:the\s+)?$/i.test(s.slice(b.end, P[0]!.at)) &&
        /^\s+(?:and|to)\s+(?:the\s+)?$/i.test(s.slice(P[0]!.end, P[1]!.at))
          ? P
          : null;
    if (when && pairs.length && !pairs.some((x) => when[0]!.ks.includes(x.a) && when[1]!.ks.includes(x.b)))
      return `${a.text} to ${b.text} isn't between ${list(when.map((e) => f.pts[e.ks[0]!]!))}`;
    if (both.length && !pairs.length && ![...A, ...B].some((x) => rows.includes(x.i)))
      return `${a.text} to ${b.text} is ${f.rows[both[0]!.i]}'s, not ${named(f, rows)}'s`;
    if (pairs.length && !pairs.some((x) => x.up)) return `it went from ${b.text} to ${a.text}`;
    const d = q.d.filter((x) => x.verb).at(0);
    if (pairs.length && d && !negated(c, d.at) && Math.sign(b.v - a.v) === -d.way) return `${a.text} to ${b.text} is the other way`;
  }
  // "3 of 20, down from 14", when 14 is what came after.
  const ago =
      nums.length > 1 && f.shape !== "lines" && wide(f) < 2 && inTime(f)
        ? nums.findIndex((w) => /\b(?:up|down) from\s+(?:about |just |only )?$/i.test(s.slice(0, w.at)))
        : -1,
    prior = k1(q);
  if (ago >= 0 || prior) {
    const w = prior?.w ?? nums[ago]!,
      now = prior?.now ?? nums[0]!,
      at = (x: Written) => cells.filter((y) => y.j === 0 && is(x, y)).map((y) => y.i),
      A = at(now),
      B = at(w);
    if (A.length && B.length && Math.max(...A) < Math.min(...B)) return `it went from ${now.text} to ${w.text}`;
  }
  return null;
}
/** Rows that stand in the order of time: before and after, or years. */
const inTime = (f: Field): boolean =>
  (f.rows.length === 2 && /^(?:before|pre|old|first|baseline)\b/i.test(f.rows[0]!) && /^(?:after|post|new|second|since|with)\b/i.test(f.rows[1]!)) ||
  f.rows.every((r) => /^(?:1[5-9]|20)\d\d$/.test(r.trim()));
/** "…, down from 14": a part of the sentence that only says where it came from. */
function k1({ f, m, c }: Asked): { w: Written; now: Written } | null {
  const x = wide(f) < 2 && inTime(f) ? /^\s*,?\s*(?:up|down) from\s+/i.exec(c.s) : null;
  if (!x) return null;
  const w = written(c.s).find((y) => y.at >= x[0].length - 1),
    now = written(m.s.slice(0, c.at)).filter((y) => /\d/.test(y.text) || y.v > 0)[0];
  return w && now ? { w, now } : null;
}

/* ---------------- the whole sentence ---------------- */

const order = (l: number[]) => {
  const s = [...l].sort((a, b) => a - b);
  return l.map((v) => (s.indexOf(v) + s.lastIndexOf(v)) / 2);
};
/** How far two lists go together, by their order: 1 is all the way, -1 is exactly the other way. */
export function rho(a: number[], b: number[]): number {
  const x = order(a),
    y = order(b),
    mx = mean(x)!,
    my = mean(y)!;
  let n = 0,
    p = 0,
    q = 0;
  x.forEach((v, i) => {
    n += (v - mx) * (y[i]! - my);
    p += (v - mx) ** 2;
    q += (y[i]! - my) ** 2;
  });
  return p && q ? n / Math.sqrt(p * q) : 0;
}
const GRADED =
  "more|less|fewer|higher|lower|stronger|weaker|longer|shorter|bigger|smaller|deeper|extra|added|older|younger|thicker|thinner|hotter|colder|warmer|cooler|heavier|lighter|faster|slower|closer|further";
/** Steps of one thing: "Shorter rest slowed sprints", "Heart rate fell with each stronger dose", "Each extra layer kept it hotter". */
/** "With depth", where the rows are depths: with more of it. */
const withKind = (f: Field, s: string): RegExpExecArray | null => {
  const x = /\bwith\s+([a-z]+)\b(?=\s*(?:$|[,.;]))/i.exec(s);
  return x && meets(wordsOf(`${f.p.rowIs} ${f.p.rowsAre} ${f.p.acrossName ?? ""}`), x[1]!) ? x : null;
};
function stepwise(f: Field, m: Masked): string | null {
  const at = f.shape === "lines" && f.p.across.every((a) => a.at !== undefined) ? f.p.across.map((a) => a.at!) : null,
    named1 = m.ents.filter((e) => e.of === "row").flatMap((e) => e.ks),
    row = f.rows.length === 1 ? 0 : named1.length === 1 ? named1[0]! : -1;
  if (
    written(m.s).some(
      (w) => /\d/.test(w.text) && w.unit && f.unit && !sameUnit(w.unit, f.unit) && !(f.p.acrossUnit && sameUnit(w.unit, f.p.acrossUnit)),
    )
  )
    return null;
  if (
    (!(at && row >= 0) && (!f.steps || (f.shape !== "dots" && f.shape !== "shares") || named1.length)) ||
    NOT.test(m.s) ||
    MIGHT.test(m.s) ||
    /\bcould\b/i.test(m.s) ||
    m.ents.some((e) => e.of === "pt") ||
    /\bthan\b|\buntil\b|\bup to\b|\bbut\b/i.test(m.s)
  )
    return null;
  const V = (at && row >= 0 ? f.V[row]!.map((v, j) => [at[j]!, v] as const) : f.V.map((r, i) => [f.steps![i]!, r[0]] as const)).filter(
      (x): x is readonly [number, number] => x[1] !== null && x[1] !== undefined,
    ),
    r = rho(
      V.map((x) => x[0]),
      V.map((x) => x[1]),
    ),
    s = m.s.split(",")[0]!;
  // "Fell steadily with phone time": at every step, and one that went back is one too many.
  const even = /\bsteadily\b/i.test(s) ? dirs(f, s).find((q) => q.verb) : undefined,
    line = [...V].sort((a, b) => a[0] - b[0]);
  if (
    even &&
    line.length > 2 &&
    !/^\s*(?:less|fewer|lower|weaker|shorter|smaller|younger|thinner|colder|cooler|lighter|slower|closer)\b/i.test(s) &&
    line.some((x, i) => i > 0 && Math.sign(x[1] - line[i - 1]![1]) === -even.way)
  )
    return "one step went the other way";
  if (Math.abs(r) < 0.6) return null;
  const x =
    new RegExp(`\\bwith\\s+(?:(?:each|every)\\s+)?(${GRADED})\\b`, "i").exec(s) ??
    new RegExp(`^\\s*(?:each|every)\\s+(${GRADED})\\b`, "i").exec(s) ??
    new RegExp(`^\\s*(${GRADED})\\b`, "i").exec(s) ??
    /^\s*(?:the )?(more|longer|bigger|higher|stronger)\b/i.exec(s) ??
    withKind(f, s);
  if (!x) return null;
  const up = /^(?:less|fewer|lower|weaker|shorter|smaller|younger|thinner|colder|cooler|lighter|slower|closer)$/i.test(x[1]!) ? -1 : 1;
  const rest = `${s.slice(0, x.index)}${" ".repeat(x[0].length)}${s.slice(x.index + x[0].length)}`,
    d = dirs(f, rest),
    verb = d.find((q) => q.verb),
    way = verb ? verb.way * (d.some((q) => q !== verb && /^less$/i.test(q.word)) ? -1 : 1) : d.length === 1 ? d[0]!.way : 0;
  return way && Math.sign(r) !== up * way ? "the steps go the other way" : null;
}
/** Two things measured on each: "Towns further from the sea had colder nights". */
function together(f: Field, m: Masked): string | null {
  const s = m.raw;
  if (NOT.test(s) || /\bthan\b/i.test(s) || m.ents.some((e) => e.of === "row")) return null;
  const pts = f.V.filter((r): r is number[] => r[0] !== null && r[1] !== null && r[1] !== undefined),
    r = rho(
      pts.map((x) => x[0]!),
      pts.map((x) => x[1]!),
    );
  if (pts.length < 4 || Math.abs(r) < 0.35) return null;
  const side = (j: number): Field => {
      const n = f.pts[j]!,
        u = measured(n);
      return {
        ...f,
        unit: u.unit ?? u.tail,
        sort: fieldSort(u.unit ?? u.tail, u.name || n),
        count: !(u.unit ?? u.tail),
        sense: 0,
        known: wordsOf(n).filter((w) => !w.small),
      };
    },
    X = side(0),
    Y = side(1),
    seen = [...dirs(X, s).map((d) => ({ ...d, of: 0 })), ...dirs(Y, s).map((d) => ({ ...d, of: 1 }))],
    at = [...new Set(seen.map((d) => d.at))].sort((a, b) => a - b);
  if (at.length !== 2) return null;
  // Each word goes to the measure whose words stand beside it.
  const near = (d: { end: number }, F: Field) => (meets(F.known, nounAt(s, d.end) ?? "") || meets(F.known, s.slice(d.end, d.end + 26)) ? 1 : 0),
    P = seen.filter((d) => d.at === at[0]),
    Q = seen.filter((d) => d.at === at[1]),
    both = (
      [
        [0, 1],
        [1, 0],
      ] as const
    ).flatMap(([a, b]) => {
      const p = P.find((d) => d.of === a),
        q = Q.find((d) => d.of === b);
      return p && q ? [{ sign: p.way * q.way, fit: near(p, a ? Y : X) + near(q, b ? Y : X) }] : [];
    });
  if (!both.length) return null;
  const sign = new Set(both.map((z) => z.sign)).size === 1 ? both[0]!.sign : both.sort((u, v) => v.fit - u.fit)[0]!.sign;
  return Math.sign(r) === sign ? null : `the two go ${r > 0 ? "up together" : "opposite ways"}`;
}

/** What came before what: "The ruling came before the fire". */
function outOfOrder(f: Field, m: Masked): string | null {
  if (NOT.test(m.s)) return null;
  const d = (i: number) => f.V[i]![0],
    year = (v: number) => new Date(v * 864e5).getUTCFullYear(),
    t = /\b(before|after|followed|led to|preceded|earlier than|later than|until)\b/i.exec(m.s);
  if (t) {
    const A = m.ents.filter((e) => e.end <= t.index).at(-1)?.ks ?? [],
      B = m.ents.find((e) => e.at >= t.index)?.ks ?? [],
      word = t[1]!.toLowerCase(),
      way = /^(?:before|led to|preceded|earlier than|until)$/.test(word) ? -1 : 1;
    if (
      A.length &&
      B.length &&
      !A.some((i) => B.includes(i)) &&
      !A.some((i) =>
        B.some((k) => {
          const a = d(i),
            b = d(k);
          return a === null || b === null || a === undefined || b === undefined || Math.sign(a - b) !== -way;
        }),
      )
    )
      return `${f.rows[A[0]!]} didn't come ${word} ${f.rows[B[0]!]}`;
  }
  for (const e of m.s.matchAll(/\b(first|earliest|last|latest)\b/gi)) {
    const who = m.ents.filter((x) => x.end <= e.index).at(-1);
    if (
      !who ||
      who.ks.length !== 1 ||
      !/\b(?:came|happened|was|were)\s+(?:the\s+)?$/i.test(m.s.slice(0, e.index)) ||
      !/^\s*(?:of all|$)/i.test(m.s.slice(e.index + e[0].length))
    )
      continue;
    if (isEnd(col(f, 0), who.ks[0]!, /first|earliest/i.test(e[1]!) ? -1 : 1) === false)
      return `${f.rows[who.ks[0]!]} wasn't the ${e[1]!.toLowerCase()}`;
  }
  // A year right beside an event has to be its own: "the 1882 fire", "the election of 1883".
  for (const y of m.s.matchAll(/(?<![\d,.])(1[0-9]\d\d|20\d\d)(?![\d,])/g)) {
    const v = Number(y[1]),
      own = f.V.some((r) => r[0] !== null && r[0] !== undefined && year(r[0]) === v),
      next = m.ents.find((e) => e.at >= y.index && /^\s*$/.test(m.s.slice(y.index + 4, e.at))),
      prev = m.ents.filter((e) => e.end <= y.index).at(-1),
      who = next ?? (prev && /^\s*(?:of|in|,|\()?\s*$/i.test(m.s.slice(prev.end, y.index)) ? prev : undefined);
    if (
      own &&
      who &&
      !who.ks.some((i) => {
        const x = d(i);
        return x === null || x === undefined || year(x) === v;
      })
    )
      return `${f.rows[who.ks[0]!]} wasn't in ${v}`;
  }
  // "All women could vote before 1918".
  const by = /\b(before|after|since|by|until)\s+(1[0-9]\d\d|20\d\d)(?!\d)/i.exec(m.s),
    who = by ? m.ents.filter((e) => e.end <= by.index).at(-1) : undefined;
  if (by && who?.ks.length === 1) {
    const v = d(who.ks[0]!),
      y = Number(by[2]);
    if (
      v !== null &&
      v !== undefined &&
      (/before/i.test(by[1]!) ? year(v) >= y : /by/i.test(by[1]!) ? year(v) > y : /after/i.test(by[1]!) ? year(v) <= y : false)
    )
      return `${f.rows[who.ks[0]!]} was in ${year(v)}`;
  }
  const gap = new RegExp(`\\b(${SOME}|[a-z]+-[a-z]+)\\s+years?\\b`, "i").exec(m.s);
  if (gap && m.ents.length === 2) {
    const n = written(gap[1]!)[0]?.v,
      l = m.ents[0]!.ks.flatMap((a) => m.ents[1]!.ks.map((b) => [d(a), d(b)] as const))
        .filter((x): x is readonly [number, number] => x[0] !== null && x[1] !== null && x[0] !== undefined && x[1] !== undefined)
        .map(([a, b]) => Math.abs(year(a) - year(b)));
    if (n !== undefined && l.length && l.every((x) => Math.abs(x - n) > 1)) return `they are ${l[0]} years apart`;
  }
  return null;
}
