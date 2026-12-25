import { movedMost } from "./most-moved";
import { wordsOf, type Word } from "./alike";
import { denied, eachBorne, type On } from "./denies";
import { along, onIt, reckoner, SETTING } from "./elsewhere";
import { squash, unitFactor } from "./num";
import type { Paper } from "./paper";
import type { Copied } from "./plan";
import { clausesOf, dirs, fieldOf, masked, same, wayOf, type Clause, type Dir, type Field, type Masked } from "./said";
import { material } from "./slots";
import { nullWords, sentences } from "./text";
import { strange, unheard } from "./vouch";
import { written } from "./written";

/**
 * Read it or refuse it. `denied` says when the rows go against a sentence, and says nothing when it can't read one, so
 * silence from it proves nothing. Here each word that claims something is borne out in one of two ways:
 *   - the rows would deny its opposite ("slower" can stand when "quicker" is denied), or
 *   - the write-up says the same of the same things, and never the opposite.
 * A word borne out by neither is handed back, and the title isn't used until somebody has said it is right.
 */
type Axis = [name: string, less: string, more: string];
const AXES: Axis[] = [
  [
    "level",
    "shortened shortens shorten fell fall falls fallen falling decreased decrease decreases dropped drop drops declined decline declines lost lose loses losing shrank shrinks shrunk down cut cuts lowered lowers lower lowest reduced reduces reduce less least fewer fewest smaller smallest under below slipped slips dipped short missed misses miss halved halves",
    "lengthened lengthens lengthen rose rise rises risen rising increased increase increases grew grow grows grown gained gain gains climbed climbs jumped jumps up lifted lifts raised raises raise boosted boosts higher highest more most larger largest bigger biggest greater greatest above over passed passes exceeded exceeds doubled doubles added add adds reached reaches topped hit",
  ],
  [
    "pace",
    "slow slower slowest slowed slows slowly slowing slowdown slowdowns",
    "fast faster fastest quick quicker quickest quickly sped speeds quickened",
  ],
  ["heat", "cool cooler coolest cooled cools cold colder coldest", "hot hotter hottest warm warmer warmest warmed warms"],
  ["firm", "soft softer softest softened loose looser", "hard harder hardest firm firmer firmest stiff stiffer stiffest"],
  ["strong", "weak weaker weakest weakened", "strong stronger strongest strengthened"],
  ["long", "short shorter shortest", "long longer longest"],
  ["wide", "narrow narrower narrowest", "wide wider widest"],
  ["tall", "shorter shortest", "tall taller tallest"],
  ["deep", "shallow shallower shallowest", "deep deeper deepest"],
  ["good", "worse worst bad failed fails fail worsened", "better best good improved improves improve worked works succeeded"],
  ["early", "early earlier earliest sooner soonest before", "late later latest after"],
  ["order", "first ahead overtook", "last behind"],
  ["light", "dim dimmer dimmest dimmed faded fades fade fading", "bright brighter brightest brightened brightens brighten"],
  ["dense", "thin thinner thinnest sparse sparser rarer rarest", "dense denser densest thick thicker thickest commoner commonest"],
  ["sound", "quiet quieter quietest", "loud louder loudest"],
  ["mood", "sad sadder saddest", "happy happier happiest"],
  ["near", "near nearer nearest close closer closest", "far further furthest farther farthest"],
  ["age", "young younger youngest new newer newest", "old older oldest"],
  ["weight", "light lighter lightest", "heavy heavier heaviest"],
  ["round", "sharp sharper sharpest flat flatter flattest", "round rounder roundest"],
  ["shape", "smooth smoother smoothest", "rough rougher roughest"],
  ["wet", "dry drier driest dried", "wet wetter wettest"],
  [
    "win",
    "lost loses refused rejected dismissed failed fail",
    "beat beats won wins win succeeded succeed allowed granted accepted upheld success successful",
  ],
  ["count", "rare rarely seldom", "often common commonly frequent frequently"],
];
const SIDE = new Map<string, [string, 1 | -1][]>();
for (const [name, less, more] of AXES)
  for (const [l, way] of [
    [less, -1],
    [more, 1],
  ] as const)
    for (const w of l.split(" ")) SIDE.set(w, [...(SIDE.get(w) ?? []), [name, way]]);
/** The word that says the opposite, in the same form. */
const PAIRS = `rose fell|rise fall|rises falls|risen fallen|rising falling|increased decreased|increase decrease|increases decreases|grew shrank|grow shrink|grows shrinks|gained lost|gain lose|gains loses|climbed dropped|climbs drops|jumped dropped|up down|lifted lowered|lifts lowers|raised lowered|raises lowers|raise lower|lengthened shortened|lengthens shortens|lengthen shorten|boosted cut|boosts cuts|added took|more less|more fewer|most least|most fewest|higher lower|highest lowest|bigger smaller|biggest smallest|larger smaller|largest smallest|greater smaller|greatest smallest|above below|over under|passed missed|passes misses|reached missed|reaches misses|exceeded missed|doubled halved|doubles halves|faster slower|fastest slowest|quicker slower|quickest slowest|quickly slowly|fast slow|quick slow|sped slowed|hotter cooler|hottest coolest|warmer colder|warmest coldest|warmed cooled|warms cools|hot cold|warm cold|harder softer|hardest softest|firmer softer|firmest softest|stiffer softer|stronger weaker|strongest weakest|strengthened weakened|longer shorter|longest shortest|wider narrower|widest narrowest|taller shorter|tallest shortest|deeper shallower|deepest shallowest|better worse|best worst|improved worsened|improves worsens|worked failed|works fails|earlier later|earliest latest|sooner later|before after|first last|ahead behind|overtook trailed|brighter dimmer|brightest dimmest|brightened faded|brightens fades|denser thinner|densest thinnest|thicker thinner|thickest thinnest|louder quieter|loudest quietest|happier sadder|happiest saddest|nearer further|nearest furthest|closer further|closest furthest|older younger|oldest youngest|heavier lighter|heaviest lightest|rounder flatter|roundest flattest|smoother rougher|wetter drier|wettest driest|beat trailed|beats trails|won lost|wins loses|commonest rarest|commoner rarer|declined rose|declines rises|slipped rose|dipped rose|reduced raised|reduces raises|cut raised|cuts raises|dropped rose|drops rises|drop rise|slowed quickened|slows quickens|overtook trailed`;
const OPPOSITE = new Map<string, string[]>();
for (const p of PAIRS.split("|")) {
  const [a, b] = p.split(" ") as [string, string];
  for (const [x, y] of [
    [a, b],
    [b, a],
  ] as const)
    if (!OPPOSITE.get(x)?.includes(y)) OPPOSITE.set(x, [...(OPPOSITE.get(x) ?? []), y]);
}
/** Words for all of them, or none. */
const WHOLE = /\b(?:all|every|each|both|always|never|none|nobody|no|only|nothing|neither|throughout)\b/gi;

const COUNTS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** It speaks of some of the rows and not of them all. "Coolest of three", with three drawn, is all of them. */
const some = (t: string, n: number): boolean =>
  APART.test(t.replace(new RegExp(`\\bof (?:the |our |all )?(?:${n}|${COUNTS[n] ?? n})\\b`, "gi"), " "));
export type Unread = { word: string; at: number };
/** The words that claim something, with where they stand. */
const APART =
  /\b(?:of (?:the |our |all )?(?:two|three|four|five|six|seven|eight|nine|ten|\d+)|among|amongst|apart from|except|other than|outside|not counting|leaving out|without|once|after setting)\b/i;
const NOUN = /^(?:rise|fall|drop|increase|decrease|gain|loss|cut|lift|boost|raise|climb|decline)$/i,
  IDIOM =
    /^(?:took\b|beats?\s+(?:a|per|\d)|gr[eo]ws?\s+(?:the|a|an|our|more)\s|(?:won|lost)\s+(?:the )?(?:most|more|least|fewer|fewest)\b|(?:falls?|fell)\s+(?:between the|within|into|on|short)\b)/i;
export function claimWords(text: string): Unread[] {
  return [...text.matchAll(/[A-Za-z]+(?:-[a-z]+)*/g)].flatMap((m) =>
    OPPOSITE.has(m[0].toLowerCase()) &&
    !IDIOM.test(text.slice(m.index)) &&
    !(
      NOUN.test(m[0]) &&
      /\b(?:the|a|an|each|every|its|this|that|any|no|per)\s+(?:[\w\u00b0%.\u00b5\/-]+\s+){0,3}$/i.test(text.slice(0, m.index)) &&
      !/\b(?:did|didn't|not|to|will|made)\s+(?:\w+\s+)?$/i.test(text.slice(0, m.index)) &&
      /^\s*(?:$|[,.;:]|(?:in|of|after|from|was|were|is|are|did|had|has|came|on|at|for|to|cost|created|made|left|but|and)\b)/i.test(
        text.slice(m.index + m[0].length),
      )
    )
      ? [{ word: m[0], at: m.index }]
      : [],
  );
}
const cased = (as: string, w: string) => (/^[A-Z]/.test(as) ? w.charAt(0).toUpperCase() + w.slice(1) : w);
const swap = (s: string, u: Unread, w: string) => `${s.slice(0, u.at)}${cased(u.word, w)}${s.slice(u.at + u.word.length)}`;

/** The rows, or the write-up, bear this word out. */
export const flips = (p: Copied, text: string, u: Unread, on: On): string[] =>
  OPPOSITE.get(u.word.toLowerCase())!.map((w) => `${w}: ${denied(p, swap(text, u, w), on) ?? "-"}`);
export function byRows(p: Copied, text: string, u: Unread, on: On): boolean {
  return OPPOSITE.get(u.word.toLowerCase())!.some((w) => denied(p, swap(text, u, w), on) !== null);
}

const EMPTY =
  /^(?:the|a|an|of|in|on|at|to|for|from|by|and|or|but|with|without|than|as|was|were|is|are|be|been|did|do|does|had|has|have|it|its|their|our|my|this|that|these|those|when|while|which|who|not|no|only|just|still|about|per|each|every|all|both|there|so|then|over|under|after|before|since|up|down|out|off|into|through|against|between|except|more|most|less|least|one|two|three|got|get|gets|made|make|makes|gave|give|gives|went|took|sign|clearly|nearly|almost|even|reaching|reached|ending|starting|against|average|mean|overall|percent|cent|point|time|times)$/;
const content = (s: string): Word[] => wordsOf(s).filter((w) => !w.small && !EMPTY.test(w.w) && !SIDE.has(w.w));
const TOP = /^(?:[a-z]+est|most|least|best|worst|top|first|last)$/i;
type Line = {
  text: string;
  /** One part of a sentence that has no others, so both ways in it are said of the same thing. */ whole: boolean;
  /** The parts of a sentence that has several. */ parts?: { words: Word[]; sides: { axis: string; way: 1 | -1; word: string }[] }[];
  words: Word[];
  sides: { axis: string; way: 1 | -1; word: string }[];
  nil: boolean;
};
type Read = { lines: Line[]; often: Map<string, number>; all: Word[]; raw: string };
const NEG =
    /^(?:not|no|never|none|nor|neither|without|hardly|barely|cannot|nobody|(?:did|does|do|was|were|is|are|has|had|have|could|would|should|wo|ca)nt)$/,
  NIL =
    /\bno (?:clear |real |meaningful |significant |good )?(?:evidence|sign|proof|link|hint)\b|\bnot? (?:enough|clear|show(?:n)?|find|found|see|seen) (?:evidence|sign|that|any)\b/i,
  read = new WeakMap<Paper, Read>();
/** Each word of direction, turned round by a "not" just before it. */
const sidesIn = (s: string): { axis: string; way: 1 | -1; word: string }[] => {
  const t = [
    ...s
      .toLowerCase()
      .replace(/['\u2019]/g, "")
      .matchAll(/[a-z]+/g),
  ].map((m) => m[0]);
  return t.flatMap((w, k) =>
    (SIDE.get(w) ?? []).map(([axis, way]) => ({
      axis,
      word: w,
      way: (t.slice(Math.max(0, k - 4), k).some((x) => NEG.test(x)) ||
      NIL.test(t.slice(0, k).join(" ")) ||
      /\b(?:failed|fails|fail) to\b/.test(t.slice(Math.max(0, k - 4), k).join(" "))
        ? -way
        : way) as 1 | -1,
    })),
  );
};
function readOf(paper: Paper): Read {
  let l = read.get(paper);
  if (l) return l;
  const lines = sentences(paper.text.replace(/\bwork(?:ed|s|ing)? out\b/gi, "reckoned"))
      .filter((s) => s.under !== "table")
      .flatMap((s, i, all) =>
        /^(?:that|this|it|these|those|which) (?:is|was|were|are|means?|meant|makes?|made|puts?|came|comes)\b/i.test(s.text.trim()) &&
        i &&
        all[i - 1]!.text.length + s.text.length < 420
          ? [s, { ...s, text: `${all[i - 1]!.text.replace(/[.!]\s*$/, "")}, and ${s.text}`, joined: true }]
          : [s],
      )
      .flatMap((s) => {
        const parts = s.text
          .split(/(?<=[a-z\d%)])[,;:]\s+|\s+(?=(?:but|while|whereas|although|though|because|and then|and the|and it|and they|and only|so that)\s)/i)
          .filter((x) => x.trim());
        return [s.text, ...(parts.length > 1 ? parts : [])].map((text, k) => ({
          text,
          whole: parts.length < 2,
          parts: !k && parts.length > 1 ? parts.map((x) => ({ words: wordsOf(x), sides: sidesIn(x) })) : undefined,
        }));
      })
      .map(
        (s): Line => ({
          text: s.text,
          whole: s.whole,
          ...(s.parts ? { parts: s.parts } : {}),
          words: wordsOf(s.text),
          sides: sidesIn(s.text),
          nil:
            nullWords(s.text) ||
            /\bno (?:clear |real |meaningful |significant )?(?:evidence|sign|difference|effect|link|association|relationship|change)\b|\b(?:unchanged|no (?:faster|slower|better|worse|different|higher|lower)|hardly (?:changed|moved)|(?:did not|didn't) (?:change|move|get|become|make|go)|(?:almost|about|nearly|much) the same|the same as)\b/i.test(
              s.text,
            ),
        }),
      ),
    often = new Map<string, number>();
  for (const x of lines) for (const w of new Set(x.words.map((q) => q.w))) often.set(w, (often.get(w) ?? 0) + 1);
  const all = [...paper.grids, ...paper.long].flatMap((g) => [g.name, ...g.cells.flat()]).filter((c) => c && c.length < 200),
    seen = new Map<string, Word>();
  for (const t of [paper.text, ...all, ...paper.cards]) for (const w of wordsOf(t)) if (!seen.has(w.w)) seen.set(w.w, w);
  l = { lines, often, all: [...seen.values()], raw: paper.text.toLowerCase() };
  read.set(paper, l);
  return l;
}
const is = (w: Word, q: Word) => (w.n !== undefined ? q.n === w.n : q.n === undefined && same(q, w));
/** What the write-up says of the same things: 1 the same, -1 the opposite, 0 neither or both. A rare word tells more than a common one, and a number most. */
export function bySource(text: string, u: Unread, paper: Paper, f?: Field | null, odd: string[] = [], tell?: (s: string) => void): number {
  const R = readOf(paper),
    sides = SIDE.get(u.word.toLowerCase()) ?? [],
    mine = content(text),
    before = text.slice(0, u.at),
    by = before
      .toLowerCase()
      .replace(/['\u2019]/g, "")
      .split(/[^a-z]+/)
      .filter(Boolean)
      .slice(-4),
    neg = by.some((x) => NEG.test(x)) || NIL.test(before) || /\b(?:failed|fails|fail) to\s+(?:\w+\s+)?$/i.test(before);
  if (!sides.length || !mine.length) return 0;
  const worth = (w: Word) => (w.n !== undefined ? (w.n > 12 || !Number.isInteger(w.n) ? 3 : 1) : 2 / Math.sqrt(1 + (R.often.get(w.w) ?? 0))),
    total = mine.reduce((n, w) => n + worth(w), 0),
    named = f
      ? new Set(
          masked(f, text)
            .ents.filter((e) => e.of === "row")
            .flatMap((e) => e.ks),
        )
      : null,
    need = mine.filter((w) => w.n === undefined && odd.includes(w.w)),
    est = TOP.test(u.word) && !/^(?:first|last)$/i.test(u.word);
  let yes = 0,
    no = 0,
    nil = 0,
    a = "",
    b = "";
  for (const l of R.lines) {
    const got = mine.filter((w) => l.words.some((q) => is(w, q))),
      n = got.reduce((x, w) => x + worth(w), 0) / Math.sqrt(1 + l.words.length / 60);
    if (!got.length || n < total * 0.34) continue;
    // It speaks of other rows and not of the one in the title.
    // A sentence of several parts, where the part that says so speaks of something else.
    if (
      l.parts &&
      need.length &&
      !l.parts.some((x) => x.sides.some((q) => sides.some(([a1]) => a1 === q.axis)) && need.some((w) => x.words.some((q) => is(w, q))))
    )
      continue;
    const theirs =
      f && named?.size
        ? new Set(
            masked(f, l.text)
              .ents.filter((e) => e.of === "row")
              .flatMap((e) => e.ks),
          )
        : null;
    if (theirs?.size && ![...theirs].some((i) => named!.has(i))) continue;
    const has = (way: 1 | -1) =>
        l.sides.some((x) => (!est || TOP.test(x.word)) && sides.some(([q, t]) => x.axis === q && x.way === t * (neg ? -1 : 1) * way)),
      word = l.words.some((w) => w.w === u.word.toLowerCase()),
      y = has(1) || (neg && l.nil && !has(-1)),
      none = !neg && l.nil && n > total * 0.6,
      z = has(-1) || none;
    if (none && n > nil) nil = n;
    if (y && !none && (!z || word) && need.filter((w) => !got.includes(w)).length <= need.length / 3 && n > yes) {
      yes = n;
      a = l.text;
    }
    if (z && !y && n > no) {
      no = n;
      b = l.text;
    }
  }
  tell?.(`${u.word}: yes ${(yes / total).toFixed(2)} "${a.slice(0, 90)}" no ${(no / total).toFixed(2)} "${b.slice(0, 90)}"`);
  return nil > 0 && nil >= yes ? -2 : yes > no * 1.05 && yes > 0 ? 1 : no > yes * 1.25 && no >= total * 0.5 ? -1 : 0;
}
/** Every row's own numbers the other way round, one row at a time: "all four fell" is read when one that rose would deny it. */
function broken(p: Copied, i: number): Copied {
  const all = p.rows.flatMap((r) => r.cells).flatMap((c) => (c ? [c.v] : [])),
    lo = Math.min(...all),
    hi = Math.max(...all);
  return {
    ...p,
    rows: p.rows.map((r, k) =>
      k !== i
        ? r
        : {
            ...r,
            cells:
              p.kind === "pairs" || p.kind === "sides" || p.kind === "lines"
                ? [...r.cells].reverse()
                : p.kind === "shares"
                  ? r.cells.map((c, j) => (c && j === 0 && r.cells[1] ? { ...c, v: r.cells[1]!.v - c.v } : c))
                  : r.cells.map((c) => (c ? { ...c, v: lo + hi - c.v } : c)),
          },
    ),
  };
}
export function wholeRead(p: Copied, text: string, on: On): boolean {
  return p.rows.some((_, i) => denied(broken(p, i), text, on) !== null);
}

/** Words that say one thing did it, or did nothing. Only the write-up can bear these out. */
const CAUSE =
  /\b(?:caus(?:e[ds]?|ing)|creat(?:e[ds]?|ing)|cost(?:s)?(?=\s+(?:the\s+|our\s+|young\s+|[a-z]+s\s|jobs))(?!\s+(?:the\s+)?(?:most|least|more|less|same|biggest|smallest|highest|lowest)\b)|destroy(?:ed|s)|kill(?:ed|s)|harm(?:ed|s)?|damag(?:ed|es)|prevent(?:ed|s)?|stopp?(?:ed|s)(?!\s+[a-z]+ing\b)|prov(?:ed?|es|en)|because|thanks to|due to|made\s+(?:no|any|a)\s+difference|(?:no|any|little|lasting)\s+(?:lasting\s+)?(?:effect|difference|harm|impact))\b/gi;
const CAUSES: [RegExp, RegExp][] = [
  [/^creat/i, /\bcreat(?:e[ds]?|ing)\b/i],
  [/^cost/i, /\b(?:cost|lost)\b/i],
  [/^(?:caus|made|because|thanks|due)/i, /\b(?:caus(?:e[ds]?|ing)|because of|thanks to|due to|led to|result of)\b/i],
  [/^(?:destroy|kill|harm|hurt|damag|no\s.*harm)/i, /\b(?:harm|hurt|damag|destroy|kill|worse)/i],
  [/^prevent/i, /\bprevent/i],
  [/^stop/i, /\bstop/i],
  [/^prov/i, /\bprov(?:e|en|ed|es)\b/i],
];
const HEDGED =
  /\b(?:worr(?:y|ied)|fear(?:s|ed)?|claim(?:s|ed)?|argu(?:e|es|ed)|people say|often|usually|theory|predict\w*|expect\w*|would|should|can(?:no|')?t|could(?:n't| not)|does(?:n't| not)|do(?:n't| not)|not|may|might|perhaps|whether|if)\b/i;
/** Praise and boasts: nothing on a graph can show them. */
const PRAISE =
  /\b(?:outstanding|world-?class|excellent|amazing|incredible|remarkable|brilliant|impressive|exceptional|perfect(?:ly)?|extraordinary|superb|genius|groundbreaking|revolutionary|unbeatable|award-?winning|best (?:in|of) (?:the )?(?:country|world|class|uk|university|year))\b/i;

export type Doubted = {
  /** The word or the number nothing bears out. */ word: string;
  /** The rows or the write-up say otherwise. */ against: boolean;
  kind: "way" | "whole" | "cause" | "number" | "same" | "nothing" | /** A number the write-up has and the graph hasn't: "the 36 bus". */ "told";
};
/** The number stands in the write-up as it is written, on its own. */
const inWords = (paper: Paper, n: string): boolean =>
  new RegExp(`(?<![\\d.,])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\d]|[.,]\\d)`).test(paper.text);
const EQUAL =
    /(?<!\b(?:twice|half|times|nearly|almost|third|quarter)\s)\b(?:as (?:well|good|bad|much|many|often|fast|long|high|low|strong|far)\b(?=.*\bas\b)|the same|the same amount|(?:in )?equal (?:numbers?|shares?|parts?|measure)|equally|evenly|level with|match(?:ed|es)|no different|unchanged|stay(?:ed|s) the same|closed the gap)\b/gi,
  SAMES =
    /\b(?:as (?:well|good|much|many|often) as|same|equal(?:ly)?|even(?:ly)?|level|match(?:ed|es)?|close(?:ly)? to|within|no different|no (?:real |clear |significant )?difference|nothing (?:in it|between)|unchanged|little change|closed)\b/i;
const OVER =
    /\b(?:over|above|past|pass(?:ed|es)?|exceed(?:ed|s)?|clear(?:ed|s)?|topped|broke(?= (?:the|its|their|our))|went (?:over|past)|goes over)\b/i,
  UNDER =
    /\b(?:under|below|before(?= (?:(?:the|its|our|their) )?(?:[\w']+ ){0,2}(?:limit|target|threshold|stress|guideline|standard|cut-?off|line)\b)|short of|miss(?:ed|es)?|within|inside|stay(?:ed|s) (?:under|below|within))\b/i,
  MEETS = /\b(?:met|meets?|beat|beats|reach(?:ed|es)?|hit|hits|brought|brings?|kept to)\b/i;
const NOTS = /\b(?:not|never|no|none|nobody|neither|nor|without|didn't|doesn't|don't|failed to|fails to|hardly)\b/i;
/** Which side of the limit is the good one, by the write-up: "at least 4 hours", "no more than 20 minutes". */
function goodSide(p: Copied, f: Field, paper?: Paper): 1 | -1 | 0 {
  const l = p.limit!,
    at = [l.name, ...(paper ? readOf(paper).lines.map((x) => x.text) : [])].filter(
      (x, k) =>
        !k ||
        written(x).some(
          (w) =>
            Math.abs(w.v - Math.abs(l.v)) < 1e-9 ||
            (!!w.unit && !!f.unit && Math.abs(Math.abs(w.v) * (unitFactor(w.unit, f.unit) ?? 1) - Math.abs(l.v)) < 1e-9),
        ),
    ),
    up = at.some((x) =>
      /\b(?:at least|minimum|or more|no less than|not less than|or above|or over|needs? to (?:be|stay) (?:over|above)|pass mark)\b/i.test(x),
    ),
    down = at.some((x) =>
      /\b(?:at most|maximum|no more than|not more than|or less|or below|or under|up to|within|legal limit|safe limit|upper limit|cap|should stay (?:under|below))\b/i.test(
        x,
      ),
    );
  return up && !down ? 1 : down && !up ? -1 : f.good || (/\blimit\b/i.test(l.name) ? -1 : 0);
}
/** Every place a clause's words about the limit are said of, on the side they say: true, false, or null when there is no saying. */
const CROSSES =
  /\b(?:fell|falls?|dropp?(?:ed|s)?|dipp?(?:ed|s)?|sank|sinks?|slid|slipped|went|goes|came|comes|rose|rises?|climb(?:ed|s)|grew|jump(?:ed|s)|got|passes|passed|crossed)\s*(?:to\s+)?(?:just\s+|well\s+|back\s+)?$/i;
/** Whether a run goes over a limit and stays there, at the place the title gives where it gives one along the steps. */
function crosses(p: Copied, v: number[], ok: (x: number) => boolean, s: string, at: number, limit: { v: number }): boolean {
  const last = v.length - 1;
  if (!ok(v[last]!)) return v.some((x, i) => i > 0 && ok(x) && !ok(v[i - 1]!));
  let k = last;
  while (k > 0 && ok(v[k - 1]!)) k--;
  if (k === 0) return false;
  const steps = p.across.map((a) => written(a.name)[0]),
    unit = p.acrossUnit ?? steps.find((w) => w?.unit)?.unit,
    place = written(s).find((w) => w.at > at && Math.abs(w.v - limit.v) > 1e-9 && !!w.unit && (!unit || w.unit === unit));
  if (!place || v.length !== steps.length || steps.some((w) => !w)) return true;
  const [a, b] = [steps[k - 1]!.v, steps[k]!.v];
  return place.v >= Math.min(a, b) - 1e-9 && place.v <= Math.max(a, b) + 1e-9;
}
function ofLimit(p: Copied, f: Field, c: Clause, s: string, paper?: Paper): boolean | null {
  const l = p.limit;
  if (!l || l.on !== "values") return null;
  const name = wordsOf(l.name).filter((w) => !w.small && w.n === undefined),
    said = wordsOf(c.s).filter((w) => w.n === undefined),
    about =
      written(c.s).some(
        (w) =>
          Math.abs(Math.abs(w.v) - Math.abs(l.v)) < 1e-9 ||
          (!!w.unit && !!f.unit && Math.abs(Math.abs(w.v) * (unitFactor(w.unit, f.unit) ?? 1) - Math.abs(l.v)) < 1e-9),
      ) ||
      /\b(?:limit|target|threshold|standard|goal|guideline|cut-?off)\b/i.test(c.s) ||
      name.some((w) => said.some((q) => same(w, q)));
  if (!about) return null;
  const over = OVER.exec(c.s),
    under = UNDER.exec(c.s),
    meets = MEETS.exec(c.s) ?? /\bfail(?:s|ed)?\b(?! to)/i.exec(c.s),
    k = [over, under, meets].filter((x): x is RegExpExecArray => !!x).sort((a, b) => a.index - b.index)[0];
  if (!k) return null;
  const neg = NOTS.test(c.s.slice(0, k.index)),
    side = goodSide(p, f, paper),
    miss = /^(?:miss|fail)/i.test(k[0]);
  // "Missed four hours" is under it where more is better and over it where less is, and "met" is the good side. When nobody says which is good, it can't be read.
  if ((k === meets || miss) && !side) return null;
  const way = (k === over ? 1 : k === under && !miss ? -1 : side) * (miss ? -1 : 1),
    rows = c.rows.length ? c.rows : f.rows.map((_, i) => i),
    pts = c.pts.length ? c.pts : null,
    whole = /\b(?:all|every|each|both|always|throughout)\b/i.test(c.s);
  const upto =
    /\b(?:up to|down to|until|till|through|from)\s+$/i.test(c.s.slice(0, c.ents.find((e) => e.of === "pt")?.at ?? 0)) && pts?.length === 1
      ? /\bfrom\s+$/i.test(c.s.slice(0, c.ents.find((e) => e.of === "pt")!.at))
        ? f.pts.map((_, j) => j).filter((j) => j >= pts[0]!)
        : f.pts
            .map((_, j) => j)
            .filter((j) => (/\b(?:until|till)\s+$/i.test(c.s.slice(0, c.ents.find((e) => e.of === "pt")!.at)) ? j < pts[0]! : j <= pts[0]!))
      : pts;
  const is = rows
    .map((i) => {
      const v = (upto ? upto.map((j) => f.V[i]![j]) : f.shape === "pairs" ? [f.V[i]!.at(-1)] : f.V[i]!).filter(
        (x): x is number => x !== null && x !== undefined,
      );
      if (!v.length) return null;
      const ok = (x: number) => way * (x - l.v) >= (k === meets ? -Math.abs(l.v) * 0.006 : 0);
      // "Fell below 2% about 3.2 m in": it was on the other side first, crossed, and stayed there. A place given with it has to lie between the two steps the crossing is between.
      if (!upto && f.shape === "lines" && k !== meets && !miss && CROSSES.test(c.s.slice(0, k.index))) return crosses(p, v, ok, c.s, k.index, l);
      return upto || f.shape !== "lines" ? v.every(ok) : whole || way < 0 ? v.every(ok) : v.some(ok);
    })
    .filter((x): x is boolean => x !== null);
  if (!is.length) return null;
  const n = is.filter(Boolean).length,
    count = written(c.s).find(
      (w) => !/\d/.test(w.text) && w.v <= rows.length && !w.unit && /^\s*(?:(?:only|just|all|but|and|the)\s+)*$/i.test(c.s.slice(0, w.at)),
    )?.v;
  if (neg) return n === 0 ? true : /\b(?:none|no|never|nobody|neither)\b/i.test(c.s) ? false : n < is.length;
  return count !== undefined && count < rows.length
    ? n === count
    : c.rows.length || whole || rows.length === 1
      ? n === is.length
      : n === is.length
        ? true
        : null;
}
/** "Rose from 24% to 67%": the two numbers say which way it went. */
function fromTo(t: string): { at: number; end: number; up: boolean } | null {
  const m =
    /\bfrom\s+(?:about |just |only |nearly |over )?([\u00a3$\u20ac]?[\d,]*\.?\d+)\s*\S{0,6}(?:\s+[a-z%]{1,9}){0,2}?\s+(?:up |down |just |only )?to\s+(?:about |just |only |nearly |over )?([\u00a3$\u20ac]?[\d,]*\.?\d+)/i.exec(
      t,
    );
  if (!m) return null;
  const [a, b] = [m[1]!, m[2]!].map((x) => Number(x.replace(/[^\d.]/g, ""))) as [number, number];
  const year = (x: number) => x >= 1500 && x <= 2100 && Number.isInteger(x);
  return a === b || (year(a) && year(b)) ? null : { at: m.index, end: m.index + m[0].length, up: b > a };
}
const RISES =
    /^(?:rose|rise|rises|grew|grows?|climb(?:ed|s)|jump(?:ed|s)|increased?|increases|gained|gains|lifted|lifts|raised|raises|boosted|boosts|up)$/i,
  FALLS =
    /^(?:fell|falls?|dropp?(?:ed|s)?|decreased?|decreases|declined|declines|lost|loses|lowered|lowers|reduced|reduces|cut|cuts|shrank|shrinks|slipped|slips|down)$/i;

const OF: Record<string, RegExp> = {
  weight: /weigh|\bmass\b|\b(?:kg|g|mg|kilos?|grams?|stone)\b/i,
  long: /length|\blong\b|duration/i,
  wide: /width|diameter|\bwide\b/i,
  tall: /height|\btall\b/i,
  deep: /depth|\bdeep\b/i,
  heat: /temperature|\u00b0C|\bheat\b/i,
  strong: /strength|\bforce\b|\bMPa\b/i,
  age: /\bages?\b/i,
  sound: /noise|sound|loudness|\bdB\b/i,
  light: /\blux\b|brightness|daylight|\blight level/i,
  wet: /rain|moisture|humidity/i,
  near: /distance|\bfar\b/i,
  firm: /firmness|hardness|stiffness/i,
  dense: /thickness|density/i,
};
/** Which way a word points on this graph: the engine's own reading, or its pair's when the pair is what was measured ("sharper" where roundness was). */
function orient(f: Field, word: string): 1 | -1 | 0 {
  const w = word.toLowerCase(),
    way = wayOf(f, w);
  if (way) return way;
  for (const [a, k] of SIDE.get(w) ?? []) {
    if (OF[a]?.test(`${f.p.measure} ${f.unit ?? ""}`)) return k;
    const ax = AXES.find(([n]) => n === a)!,
      own = wordsOf(f.p.measure)
        .filter((x) => x.n === undefined && x.w.length > 3)
        .map((x) => x.w.slice(0, 4)),
      hit = (l: string) =>
        !/^(?:level|early|order|win|good|count)$/.test(a) &&
        l.split(" ").some((x) => f.stems.some((q) => x === q) || (x.length > 3 && own.includes(x.slice(0, 4))));
    if (a === "pace" && /\b(?:rate|speed|pace|velocity)\b/i.test(f.p.measure)) return k;
    if (hit(ax[2])) return k;
    if (hit(ax[1])) return -k as 1 | -1;
  }
  return 0;
}
/** Which rows a title speaks of: by the names in it, by a word only one of them has ("large swings" where the other is "small swings"), or the one row whose every word is there ("the 2 mm fin gap" for "2 mm gap"). In the order the title names them. */
function rowsIn(f: Field, m: Masked, t: string): number[] {
  const l = [
    ...new Set(
      m.ents
        .filter((e) => e.of === "row")
        .sort((a, b) => a.at - b.at)
        .flatMap((e) => e.ks),
    ),
  ];
  if (l.length || f.rows.length < 2 || f.rows.length > 12) return l;
  const w = wordsOf(t),
    names = f.rows.map((r) => wordsOf(r).filter((x) => !x.small)),
    hit = names.flatMap((q, i) => (q.length > 1 && q.every((x) => w.some((y) => is(x, y))) ? [i] : []));
  if (hit.length === 1) return hit;
  const told = names.flatMap((q, i) => {
    const mine = q.filter((x) => (x.n === undefined || x.w.length > 2) && !names.some((o, k) => k !== i && o.some((y) => is(x, y)))),
      at = mine
        .map((x) => w.findIndex((y) => (x.n !== undefined ? y.n === x.n : y.w === x.w || (same(y, x) && x.w.length > 4))))
        .filter((k) => k >= 0);
    return at.length ? [{ i, at: Math.min(...at) }] : [];
  });
  return told.length === f.rows.length && f.rows.length > 2 ? [] : told.sort((a, b) => a.at - b.at).map((x) => x.i);
}
const LEAP =
  /^\s+(?:single\s+|one-\w+\s+)?(drop|fall|cut|loss|decrease|decline|dip|rise|gain|increase|jump|climb|improvement|change|difference|gap|swing|shift)s?\b/i;
/** "The biggest drop", "the smallest group", "warmest": is this row, at this place, the furthest out? Null when it can't be told. */
function furthest(p: Copied, f: Field, i: number, j: number | undefined, word: string, after: string, verb = ""): boolean | null {
  const num = (x: number | null | undefined): x is number => x !== null && x !== undefined,
    way = orient(f, word),
    leap = LEAP.exec(after)?.[1]?.toLowerCase(),
    V = f.V;
  if (V.length < 2 && !leap && f.shape !== "lines") return null;
  if (leap) {
    const size = /^(?:less|least|small|tin|mino|low|slight)/i.test(word) ? -1 : 1,
      down = /^(?:drop|fall|cut|loss|decrease|decline|dip)$/.test(leap) || (f.sort === "time" && /^(?:gain|improvement)$/.test(leap)),
      up = !down && /^(?:rise|gain|increase|jump|climb)$/.test(leap),
      of = (d: number) => (down ? -d : up ? d : Math.abs(d));
    if (f.shape !== "pairs" && f.shape !== "lines") return null;
    if (V.length > 1) {
      const d = V.map((r) => {
          const l = r.filter(num);
          return l.length > 1 ? of(l.at(-1)! - l[0]!) : null;
        }),
        mine = d[i],
        pc = V.map((r) => {
          const l = r.filter(num);
          return l.length > 1 && l[0] ? of((l.at(-1)! - l[0]!) / Math.abs(l[0]!)) : null;
        }),
        all = d.filter(num);
      if (!num(mine) || all.length < 2) return null;
      if ((up && all.every((x) => x < 0)) || leap === "improvement") {
        const t = d.map((x) => (num(x) ? Math.abs(x) : null));
        return t.every((x) => !num(x) || size * (t[i]! - x) >= -1e-9);
      }
      return all.every((x) => size * (mine - x) >= -1e-9) || pc.every((x) => !num(x) || size * (pc[i]! - x) >= -1e-9);
    }
    if (j === undefined || j < 1) return null;
    const l = V[0]!,
      step = l.map((v, k) => (k && num(v) && num(l[k - 1]) ? of(v - l[k - 1]!) : null));
    return num(step[j]) ? step.every((x) => !num(x) || size * (step[j]! - x) >= -1e-9) : null;
  }
  if (!way) return null;
  const said = [
      ...wordsOf(after.split(/[,.;:]/)[0]!)
        .filter((x) => !x.small)
        .slice(0, 2),
      ...(verb ? wordsOf(verb) : []),
    ],
    top = (v: number | null | undefined, l: number[]) => num(v) && l.every((x) => way * (v - x) >= -1e-9);
  if (f.P && said.length) {
    const col = p.across.findIndex((a) => said.some((s1) => wordsOf(a.name).some((x) => !x.small && is(x, s1))));
    if (col === 1 || (col === 0 && !wordsOf(p.measure).some((x) => said.some((q) => is(x, q))))) {
      const l = f.P.map((q) => q[col]).filter(num),
        v = f.P[i]![col];
      return num(v) ? l.every((x) => way * (v - x) >= 0) : null;
    }
  }
  const flat = f.V.flat().filter(num);
  if (
    flat.length &&
    flat.every((v) => v <= 0) &&
    /^(?:most|least|biggest|smallest|largest)$/i.test(word) &&
    !(f.shape === "pairs" || f.shape === "lines")
  ) {
    const k = /^(?:least|smallest)$/i.test(word) ? -1 : 1;
    return flat.every((x) => k * (Math.abs(V[i]![0] ?? 0) - Math.abs(x)) >= -1e-9);
  }
  if (f.signed || flat.some((v) => v < 0)) return null;
  const twos = f.shape === "pairs" || f.shape === "lines";
  if (!twos) return top(V[i]![0], V.map((q) => q[0]).filter(num));
  const run = V[i]!.filter(num);
  if (j !== undefined) {
    const v = V[i]![j];
    return (
      (top(v, V.map((q) => q[j]).filter(num)) && V.length > 1) ||
      top(v, V.flat().filter(num)) ||
      (V.length === 1 && top(v, run)) ||
      (V.length > 1 && top(v, run) ? null : false)
    );
  }
  return V[i]!.some((v, k) => top(v, V.map((q) => q[k]).filter(num))) ? null : V.length > 1 ? false : null;
}
const TOPS = /^(?:[a-z]+est|most|least|best|worst)$/i,
  TREND =
    /\b(?:as|with(?: (?:each|every|more|less|time|age|distance|depth|heat|temperature|height))?|the (?:more|further|longer|higher|warmer|hotter|deeper|older|wider)|steadily|all the way|at every step|each step|every step|kept|keeps|over time|along)\b/i,
  KEPT = /\b(?:kept|keeps|all the way|always|every (?:step|time|year|month|week|day)|at each step|steadily|throughout|continued to|never stopped)\b/i,
  MAJ =
    /\b(?:(the )?(most|majority)(?= (?!(?:\w+ly|likely|common|popular|often|expensive|in|at|by|on|after|for|with|from|when|and|but|to)\b)[a-z])|(more|fewer|less) than half|(over|under) half)\b/i;
/** Claims read here that the denier leaves alone: true, false, or not in the map. The word's place is the key. */
function readings(p: Copied, f: Field, m: Masked, all: Clause[], t: string): Map<number, boolean> {
  const V = f.V,
    every = new RegExp(
      `\\b(?:all|every one of|each of)\\s+(?:the\\s+|its\\s+|our\\s+)?(?:${V.length}|${["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"][V.length] ?? V.length})\\b`,
      "i",
    ).test(t),
    out = new Map<number, boolean>(),
    rows = every ? [] : rowsIn(f, m, t),
    pts = [...new Set(m.ents.filter((e) => e.of === "pt").flatMap((e) => e.ks))],
    whole = /\b(?:all|every|each|both|always|throughout)\b/i.test(t),
    num = (x: number | null | undefined): x is number => x !== null && x !== undefined,
    last = (r: (number | null)[]) => r.filter(num).at(-1),
    first = (r: (number | null)[]) => r.filter(num)[0],
    bare = f.signed || f.sense !== 0;
  let named1 = false;
  for (const u of claimWords(t)) {
    if (V.length > 1 && m.ents.some((e) => e.at < u.at + u.word.length && e.end > u.at)) continue;
    const w = u.word.toLowerCase(),
      way = orient(f, w),
      neg = NOTS.test(t.slice(Math.max(0, u.at - 24), u.at));
    // "The food room was the brightest", "the slow major tune was happiest": the one it names is the furthest out.
    // "The lowest starters", where a row is a starting group: that is which row it is, and no claim.
    if (TOPS.test(w)) {
      const next = wordsOf(t.slice(u.at + w.length).split(/[,.;:]/)[0]!)[0],
        prev = wordsOf(t.slice(0, u.at)).at(-1),
        of = wordsOf(p.rowIs.split(/\s+/).slice(0, -1).join(" ")).filter((x) => !x.small && !wordsOf(p.measure).some((y) => is(y, x)));
      if (of.some((x) => (next && is(x, next)) || (prev && is(x, prev)))) {
        out.set(u.at, true);
        named1 = true;
        continue;
      }
      if (named1 && /\bthe\s+$/i.test(t.slice(0, u.at))) {
        out.set(u.at, true);
        continue;
      }
    }
    // "Quicker with the phone in the other room", "lower than the small ones", "faster at 55 °C than at 15 °C".
    if (
      /^(?:[a-z]{3,}er|more|less|fewer|better|worse)$/.test(w) &&
      way &&
      !all.some((c) => c.at + (MAJ.exec(t.slice(c.at, c.at + c.s.length))?.index ?? -1e9) === u.at) &&
      !(f.shape === "shares" && (SIDE.get(w) ?? []).some(([a]) => a === "pace")) &&
      !neg &&
      !(f.signed || f.V.flat().some((v) => num(v) && v < 0)) &&
      !f.sense
    ) {
      const than = /\bthan\b/i.test(t.slice(u.at)),
        c = all.find((x) => x.at <= u.at && x.at + x.s.length > u.at),
        near = c && !than ? rows.filter((i) => !c.rows.length || c.rows.includes(i)) : rows,
        col = pts.length === 1 ? pts[0]! : undefined;
      let a: number | null | undefined, b: number | null | undefined;
      const val = (i: number) => (f.shape === "lines" || f.shape === "pairs" ? (col !== undefined ? V[i]![col] : null) : V[i]![0]);
      const plainly = /^(?:more|less)$/.test(w) && /^\s*than\b/i.test(t.slice(u.at + w.length));
      if (near.length === 2 && than && !pts.length && !plainly && (f.shape === "lines" || f.shape === "pairs")) {
        const l = V[near[0]!]!.map((x, k) => (num(x) && num(V[near[1]!]![k]) ? way * (x - V[near[1]!]![k]!) > 0 : null)).filter((x) => x !== null);
        if (l.length && (l.every(Boolean) || l.every((x) => !x) || whole)) {
          out.set(u.at, l.every(Boolean));
          continue;
        }
      } else if (near.length === 2 && than) {
        a = val(near[0]!);
        b = val(near[1]!);
      } else if (near.length === 1 && V.length === 2) {
        a = val(near[0]!);
        b = val(1 - near[0]!);
      } else if (!rows.length && V.length === 1 && pts.length === 2 && than) {
        const [x, y] = m.ents
          .filter((e) => e.of === "pt")
          .sort((q, z) => q.at - z.at)
          .flatMap((e) => e.ks);
        a = V[0]![x!];
        b = V[0]![y!];
      }
      const bound = /^\s*than\s+/i.exec(t.slice(u.at + w.length)),
        lim = bound ? written(t.slice(u.at + w.length)).find((q) => q.at <= bound[0].length + 1) : undefined;
      if (
        lim &&
        near.length &&
        !/^(?:half|a|one)\b/i.test(lim.text) &&
        !/^\s*(?:%|per ?cent|times)/i.test(t.slice(u.at + w.length + lim.end)) &&
        !m.ents.some((e) => e.at <= u.at + w.length + lim.at && e.end > u.at + w.length + lim.at)
      ) {
        const l = near.flatMap((i) => (col !== undefined ? [V[i]![col]] : f.P ? [f.P[i]![0]] : V[i]!)).filter(num);
        if (l.length) {
          const ok = l.every((x) => way * (x - lim.v) > 0 || (x === lim.v && near.some((i) => p.rows[i]!.cells.some((c) => c?.v === x && c.bound))));
          if (ok || f.shape === "dots") out.set(u.at, ok);
          continue;
        }
      }
      // "It hurt the sand more than the loam": the bigger change of the two.
      if (plainly && (f.shape === "pairs" || f.shape === "lines")) {
        const [i0, i1] = near;
        if (i0 !== undefined && i1 !== undefined && V[i0]!.every((x, k) => num(x) && num(V[i1]![k]) && way * (x - V[i1]![k]!) > 0)) {
          out.set(u.at, true);
          continue;
        }
        const d = (rows.length === 1 && V.length === 2 ? [rows[0]!, 1 - rows[0]!] : rows.length === 2 ? rows : []).map((i) => {
          const x = first(V[i]!),
            y = last(V[i]!);
          return num(x) && num(y) ? Math.abs(y - x) : null;
        });
        if (num(d[0]) && num(d[1]) && (w === "more" ? d[0]! > d[1]! : d[0]! < d[1]!)) out.set(u.at, true);
        continue;
      }
      if (f.shape === "pairs") {
        const cut = than ? u.at + /\bthan\b/i.exec(t.slice(u.at))!.index : t.length,
          side = (from: number, to: number) => {
            const e = m.ents.filter((x) => x.at >= from && x.end <= to),
              rs = [...new Set(e.filter((x) => x.of === "row").flatMap((x) => x.ks))],
              ps = [...new Set(e.filter((x) => x.of === "pt").flatMap((x) => x.ks))];
            return { r: rs.length === 1 ? rs[0]! : undefined, p: ps.length === 1 ? ps[0]! : undefined };
          },
          A = side(0, cut),
          B = side(cut, t.length);
        if (than && A.p !== undefined && B.p !== undefined && A.r !== undefined && B.r !== undefined) {
          a = V[A.r]![A.p];
          b = V[B.r]![B.p];
        } else if (!than && A.p !== undefined && (A.r !== undefined || !rows.length || whole)) {
          const l = (A.r !== undefined && !whole ? [A.r] : V.map((_, i) => i)).map((i) =>
            num(V[i]![A.p!]) && num(V[i]![1 - A.p!]) ? way * (V[i]![A.p!]! - V[i]![1 - A.p!]!) > 0 : null,
          );
          if (l.every((x) => x !== null) && (l.every(Boolean) || l.every((x) => !x) || whole)) {
            out.set(u.at, l.every(Boolean));
            continue;
          }
        }
      }
      if (num(a) && num(b) && a !== b) {
        out.set(u.at, way * (a - b) > 0);
        continue;
      }
    }
    // "Roundest at the far end, 0.66": the number says which.
    if (TOPS.test(w) && way && !neg && !rows.length && !pts.length && !LEAP.test(t.slice(u.at + w.length)) && !f.signed) {
      const hit = written(t)
        .filter((q) => /\d/.test(q.text))
        .flatMap((q) => V.flatMap((r) => r.filter((v) => num(v) && Math.abs(v - q.v) < 1e-9)));
      if (hit.length === 1) {
        const ok = V.flat().every((x) => !num(x) || way * (hit[0]! - x) >= -1e-9);
        if (ok || !/^(?:most|least|best|worst)$/i.test(w)) {
          out.set(u.at, ok);
          continue;
        }
      }
    }
    if (/^(?:best|worst)$/.test(w) && !way) {
      const hit = written(t)
          .filter((q) => /\d/.test(q.text))
          .map((q) => q.v),
        l = V.flat().filter(num);
      if (hit.some((x) => Math.abs(x - Math.max(...l)) < 0.6 || Math.abs(x - Math.min(...l)) < 0.6) && l.length > 1) {
        out.set(u.at, true);
        continue;
      }
    }
    if (
      !TOPS.test(w) ||
      neg ||
      (rows.length > 1 && !(V[0]!.length === 1 && rows.every((k) => V[k]![0] === V[rows[0]!]![0]))) ||
      MAJ.exec(t)?.index === u.at ||
      /\b(?:at least|at most)\b/i.test(t) ||
      some(t, V.length)
    )
      continue;
    const i = rows[0] ?? (V.length === 1 ? 0 : -1),
      leap = LEAP.test(t.slice(u.at + w.length));
    if (i < 0 || (pts.length > 1 && !leap)) continue;
    const e = pts.length && !leap ? m.ents.find((x) => x.of === "pt")! : null,
      at = e && /\b(?:at|in|by|on|after|for|with|during|over|before|from)\s+(?:the\s+)?$/i.test(t.slice(0, e.at)),
      ok = furthest(
        p,
        f,
        i,
        leap && pts.length > 1 ? undefined : pts[0],
        w,
        t.slice(u.at + u.word.length),
        /([a-z]+)\s+(?:the\s+)?$/i.exec(t.slice(0, u.at))?.[1],
      );
    // "The slow major tune" is one tune, and is held against them all. "Fastest at 16 items" is held against the others there.
    // "Dry sand stunted them most": more of the stunting, which may be less of the height.
    if (
      ok === false &&
      /^(?:most|least|best|worst)$/i.test(w) &&
      /^\s*(?:$|[,.;:]|(?:at|in|by|with|of|on|after|for|when|and|but)\b)/i.test(t.slice(u.at + w.length))
    )
      continue;
    if (ok !== null)
      out.set(
        u.at,
        ok && e && !at && V.length > 1 && way && !LEAP.test(t.slice(u.at + u.word.length))
          ? V.flat().every((x) => !num(x) || way * (V[i]![pts[0]!]! - x) >= -1e-9)
          : ok,
      );
  }
  // Words of change, over steps in order.
  const raw =
      V.length === 1
        ? m.ents.filter((e) => e.of === "pt").reduce((s, e) => s.slice(0, e.at) + "\u2461".repeat(e.end - e.at) + s.slice(e.end), t)
        : m.s,
    seen = dirs(f, raw),
    more = claimWords(t)
      .filter((u) => !seen.some((d) => u.at < d.end && u.at + u.word.length > d.at) && !wayOf(f, u.word) && orient(f, u.word))
      .map((u): Dir => ({ way: orient(f, u.word) as 1 | -1, at: u.at, end: u.at + u.word.length, word: u.word, verb: false }));
  const D = [...seen, ...more].sort((a, b) => a.at - b.at).filter((d) => claimWords(t).some((u) => u.at < d.end && u.at + u.word.length > d.at)),
    key = (d: Dir) => claimWords(t).find((u) => u.at < d.end && u.at + u.word.length > d.at)!.at,
    near = D[0] ? (all.find((c) => D[0]!.at >= c.at && D[0]!.at < c.at + c.s.length)?.rows ?? []) : [],
    line =
      f.shape === "lines"
        ? (near.length ? near : rows.length ? rows : V.map((_, i) => i)).map((i) => V[i]!)
        : f.steps && V.length > 2 && (f.shape === "dots" || f.shape === "shares")
          ? [V.map((r) => r[0] ?? null)]
          : f.shape === "shares" && V.length > 2 && f.rows.every((r) => /\d|before|after|week|month|year|day/i.test(r))
            ? [V.map((r) => r[0] ?? null)]
            : null,
    back = f.steps && f.steps[0]! > f.steps.at(-1)! ? -1 : 1;
  if (line && (D.length || /\bpeak/i.test(raw)) && !NOTS.test(t)) {
    const then = /\b(?:and |but )?then\b|, (?:before|and later)\b/i.exec(raw);
    const crest = /\bpeak(?:ed|s)?\b/i.exec(raw),
      after = then ? claimWords(t).find((u) => u.at > then.index && FALLS.test(u.word)) : undefined;
    if (then && crest && crest.index < then.index && !D.length && after)
      out.set(
        after.at,
        line.every((r) => {
          const l = r.filter(num),
            k = l.indexOf(Math.max(...l));
          return k < l.length - 1 && l.at(-1)! < l[k]!;
        }),
      );
    else if (then && crest && crest.index < then.index && !D.some((d) => d.at < then.index) && D.length === 1) {
      const d = D[0]!,
        ok = line.every((r) => {
          const l = r.filter(num),
            k = l.indexOf(Math.max(...l));
          return k < l.length - 1 && d.way * (l.at(-1)! - l[k]!) > 0;
        });
      out.set(key(d), ok);
    } else if (then && D.some((d) => d.at < then.index) && D.some((d) => d.at > then.index)) {
      const a = D.find((d) => d.at < then.index)!,
        b = D.find((d) => d.at > then.index)!,
        turns = (r: (number | null)[]) => {
          const l = r.filter(num);
          return l.length > 2 && l.some((_, k) => k > 0 && k < l.length - 1 && a.way * (l[k]! - l[0]!) > 0 && b.way * (l.at(-1)! - l[k]!) > 0);
        },
        ok = line.every(turns);
      out.set(key(a), ok);
      out.set(key(b), ok);
    } else if (
      D.length === 1 &&
      (!pts.length || (KEPT.test(t) && pts.length < 3)) &&
      (D[0]!.verb || D[0]!.got || /\b(?:get|gets|got|getting|becomes?|became|grew|grows)\s+(?:\w+\s+)?$/i.test(raw.slice(0, D[0]!.at))) &&
      (TREND.test(t) || KEPT.test(t))
    ) {
      const d = D[0]!,
        turned = /\b(?:less|fewer|lower|colder|cooler|shorter|smaller)\b/i.test(t.slice(d.end)) && !KEPT.test(t);
      if (!turned) {
        const from =
          pts.length && KEPT.test(t)
            ? pts.length > 1
              ? [Math.min(...pts), Math.max(...pts) + 1]
              : /\b(?:until|to|before|by)\s+(?:the\s+)?$/i.test(t.slice(0, m.ents.find((e) => e.of === "pt")!.at))
                ? [0, pts[0]! + 1]
                : [pts[0]!, 1e9]
            : [0, 1e9];
        const good = line
          .map((q) => q.slice(from[0], from[1]))
          .map((r) => {
            const l = r.filter(num);
            return KEPT.test(t)
              ? l.every((x, k) => !k || d.way * back * (x - l[k - 1]!) > -Math.abs(x) * 0.005)
              : l.length > 1 && d.way * back * (l.at(-1)! - l[0]!) > 0;
          });
        if (good.every(Boolean)) out.set(key(d), true);
        else if (good.every((x) => !x) || whole || KEPT.test(t)) out.set(key(d), false);
      }
    }
  }
  if ((f.shape === "pairs" || f.shape === "lines") && V.length > 1 && !bare && !pts.length && D.length > 1 && !NOTS.test(t)) {
    const went = (i: number, d: Dir) => {
        const a = first(V[i]!),
          b = last(V[i]!);
        return num(a) && num(b) ? d.way * (b - a) > 0 : null;
      },
      own = all.map((c) => ({ c, d: D.filter((d) => d.at >= c.at && d.at < c.at + c.s.length) })).filter((x) => x.d.length),
      es = m.ents.filter((e) => e.of === "row" && e.ks.length === 1).sort((a, b) => a.at - b.at);
    if (own.every((x) => x.d.length === 1 && x.c.rows.length))
      for (const { c, d } of own) {
        const l = c.rows.map((i) => went(i, d[0]!));
        if (l.every((x) => x !== null)) out.set(key(d[0]!), l.every(Boolean));
      }
    else if (es.length === D.length && D.every((d, k) => es[k]!.end <= d.at && (!D[k + 1] || es[k + 1]!.at >= d.end)))
      D.forEach((d, k) => {
        const x = went(es[k]!.ks[0]!, d);
        if (x !== null) out.set(key(d), x);
      });
  }
  if (
    (f.shape === "pairs" || f.shape === "lines") &&
    whole &&
    D.length === 1 &&
    D[0]!.verb &&
    !rows.length &&
    !NOTS.test(t) &&
    !bare &&
    V.length > 1
  ) {
    const d = D[0]!,
      ok = V.map((r) => {
        const a = first(r),
          b = last(r);
        return num(a) && num(b) ? d.way * (b - a) > 0 : null;
      }).filter((x) => x !== null);
    const n = written(t).find((w) => w.v === V.length || (/\d/.test(w.text) === false && w.v < V.length))?.v;
    if (ok.length > 1 && (n === undefined || n === V.length)) out.set(key(d), ok.every(Boolean));
  }
  const past = /\b(?:overtook|overtakes|caught up with|passed)\b/i.exec(m.s);
  if (past && !NOTS.test(t) && f.shape === "lines" && V.length > 1) {
    const es = m.ents.filter((e) => e.of === "row"),
      a = es.filter((e) => e.end <= past.index).at(-1)?.ks[0],
      b = es.find((e) => e.at > past.index)?.ks[0];
    if (a !== undefined && b !== undefined) {
      const A = V[a]!,
        B = V[b]!,
        up = pts.length === 1 ? pts[0]! : A.length - 1,
        d = A.map((x, k) => (num(x) && num(B[k]) ? x - B[k]! : null));
      out.set(
        past.index,
        (d.slice(0, up).some((x) => num(x) && x < 0) && num(d[up]) && d[up]! > 0) ||
          (d.slice(0, up).some((x) => num(x) && x > 0) && num(d[up]) && d[up]! < 0 && f.sort === "time"),
      );
    }
  }
  const peak = /\b(?:peak(?:ed|s)?|highest point|came top)\b/i.exec(t),
    alike = /\b(different|same)\b/i.exec(t);
  if (peak && alike && f.shape === "lines" && V.length > 1) {
    const at = V.map((r) => {
      const l = r.map((v) => (num(v) ? v : -Infinity));
      return l.indexOf(Math.max(...l));
    });
    if ((new Set(at).size === 1) !== /same/i.test(alike[1]!)) out.set(alike.index, false);
  }
  // "Most students in every group": more than half, on each row it means.
  if (f.shape === "shares")
    for (const c of all) {
      const maj = MAJ.exec(t.slice(c.at, c.at + c.s.length));
      if (!maj || maj[1]) continue;
      const most = /^(?:most|majority|more|over)/i.test(maj[0].trim()) !== NOTS.test(c.s),
        l = (c.rows.length ? c.rows : V.map((_, i) => i)).map((i) => V[i]![0]).filter(num);
      if ((c.rows.length || whole) && l.length)
        out.set(
          c.at + maj.index,
          l.every((v) => (most ? v > 50 : v < 50)),
        );
    }
  return out;
}
/** Words for a big or a sure difference. A graph of averages can't show either, so the write-up has to have said so. */
const SURE =
    /\b(?:clearly|significant(?:ly)?|definitely|easily|by far|far (?:more|less|better|worse|faster|slower|higher|lower)|dramatic(?:ally)?|huge(?:ly)?|massive(?:ly)?|vast(?:ly)?|undoubtedly|conclusively)\b/i,
  UNSURE = /\b(?:not|no|n't|isn't|wasn't|overlap\w*|within|too (?:small|close|few)|chance)\b/i;
const PART: [RegExp, number, boolean][] = [
  [/\b(?:halved|halves|by half|cut in half)\b/i, 0.5, true],
  [/\b(?:by a third)\b/i, 1 / 3, true],
  [/\b(?:by a quarter)\b/i, 0.25, true],
  [/\b(?:doubled|doubles|twice(?= (?:as|the)\b))\b/i, 2, false],
  [/\b(?:trebled|tripled)\b/i, 3, false],
];

/** What a title claims that neither the rows nor the write-up bears out. */
export function unproved(p: Copied, title: string, paper?: Paper, others: string[] = [], tell?: (s: string) => void): Doubted[] {
  const t = squash(title).replace(/[\u2018\u2019]/g, "'"),
    on: On = { others },
    f = fieldOf(p);
  if (p.kind === "dates" || !f) return [];
  const m = masked(f, t),
    all = clausesOf(m),
    out: Doubted[] = [],
    add = (said: string, against: boolean, kind: Doubted["kind"]) => {
      /* The names are covered over while the words are read. What is told has them back. */ const k = /[\u2460\u2461]/.test(said)
          ? m.s.indexOf(said)
          : -1,
        word = k < 0 ? said : t.slice(k, k + said.length);
      if (!out.some((d) => d.word === word)) out.push({ word, against, kind });
    };
  const ofStem = (at: number, end: number) => f.stems.some((x) => t.slice(at, end).toLowerCase().startsWith(x)),
    held = [p.measure, p.across[0]?.name ?? "", p.across[1]?.name ?? "", p.limit?.name ?? ""].map((n) => n.toLowerCase()),
    inName = (at: number, end: number) =>
      (!ofStem(at, end) && m.ents.some((e) => e.at < end && e.end > at)) ||
      held.some(
        (n) =>
          n.length > 4 &&
          n.includes(
            t
              .slice(at, end + 6)
              .toLowerCase()
              .trim(),
          ) &&
          t.length > end + 5,
      );
  const sure0: number[] = [],
    boast = PRAISE.exec(t);
  if (boast) add(boast[0], true, "nothing");
  const R = paper ? readOf(paper) : null;
  const graph = [onIt(p)].flatMap(wordsOf),
    mine = content(t),
    stem = f.stems.some((x) => t.toLowerCase().includes(x));
  if (
    !m.ents.length &&
    !stem &&
    mine.length &&
    !mine.some((w) => graph.some((g) => is(w, g))) &&
    !(R && R.lines.some((l) => mine.filter((w) => l.words.some((q) => is(w, q))).length >= Math.max(2, mine.length * 0.6)))
  )
    add(t, true, "nothing");
  if (f.sense > 0 || f.sense < 0)
    for (const u of claimWords(t))
      if (
        !TOPS.test(u.word) &&
        !/(?:er|more|less)$/i.test(u.word) &&
        dirs({ ...f, sense: 0 }, m.s).some((d) => d.verb && d.way === f.sense && u.at < d.end && u.at + u.word.length > d.at)
      )
        sure0.push(u.at);
  // Numbers side by side say which way it went, whatever the words are about.
  const two = fromTo(t),
    verb = two ? claimWords(t.slice(0, two.at)).findLast((u) => RISES.test(u.word) || FALLS.test(u.word)) : undefined,
    sure = new Set<number>(sure0);
  if (
    two &&
    verb &&
    !m.ents.some((e) => e.of === "pt" && e.at < two.end && e.end > two.at) &&
    f.sort !== "place" &&
    f.sort !== "star" &&
    !/\d(?:st|nd|rd|th)\b/i.test(t) &&
    !NOTS.test(t.slice(0, two.at)) &&
    two.at - verb.at < 40
  ) {
    if (RISES.test(verb.word) !== two.up) add(verb.word, true, "way");
    else sure.add(verb.at);
  }
  // A change that is below nothing on every row fell, and one that is above it on every row rose.
  if (f.shape === "dots" && (f.signed || f.sense))
    for (const u of claimWords(t)) {
      const v = f.V.flat().filter((x): x is number => x !== null),
        up = RISES.test(u.word),
        down = FALLS.test(u.word);
      if ((!up && !down) || inName(u.at, u.at + u.word.length) || !v.length) continue;
      const low = v.every((x) => x <= 0) || f.sense < 0,
        high = v.every((x) => x >= 0) && f.sense >= 0;
      const c = all.find((x) => x.at <= u.at && x.at + x.s.length > u.at),
        whose = c?.rows.length === 1 ? f.V[c.rows[0]!]![0] : undefined;
      if (whose !== undefined && whose !== null && f.signed) {
        if (up === whose > 0) sure.add(u.at);
        else add(u.word, true, "way");
      } else if (low || high) {
        if (up === high) sure.add(u.at);
        else if (dirs(f, t).length <= 1) add(u.word, true, "way");
      }
    }
  const borne: [number, number][] = [];
  for (const c of all) {
    const k = ofLimit(p, f, c, t, paper);
    if (k === null) continue;
    if (k) borne.push([c.at, c.at + c.s.length]);
    for (const u of claimWords(t))
      if (
        u.at >= c.at &&
        u.at < c.at + c.s.length &&
        (OVER.test(u.word) || UNDER.test(u.word) || MEETS.test(u.word) || /^(?:fail|won|worked|succeed)/i.test(u.word))
      ) {
        if (k) sure.add(u.at);
        else add(u.word, true, "way");
      }
    if (!k && !out.length) add(c.s.trim(), true, "way");
  }
  // "Fell at both desks": each of the two was asked, and that settles the word whatever the other rows did.
  const claims = claimWords(t);
  for (const c of all)
    if (eachBorne(f, m, c))
      for (const d of dirs(f, c.s))
        for (const u of claims) if (u.at >= c.at && u.at < c.at + d.end && u.at + u.word.length > c.at + d.at) sure.add(u.at);
  // "Beans grew the most": how far each went settles it, and how high each stood has no say.
  for (const u of claims) {
    const c = all.find((x) => x.at <= u.at && x.at + x.s.length > u.at);
    if (c && movedMost(f, c.rows, c.s, u.at - c.at)) sure.add(u.at);
  }
  const own = readings(p, f, m, all, t);
  for (const [at, ok] of own) {
    if (ok || sure.has(at)) sure.add(at);
    else add(/^[A-Za-z]+/.exec(t.slice(at))?.[0] ?? t, true, "way");
  }
  const strong = SURE.exec(t);
  if (
    strong &&
    R &&
    !NOTS.test(t.slice(0, strong.index)) &&
    !R.lines.some((l) => SURE.test(l.text) && !UNSURE.test(l.text) && mine.filter((w) => l.words.some((q) => is(w, q))).length > 1)
  )
    add(strong[0], false, "way");
  for (const u of claims) {
    if (
      sure.has(u.at) ||
      out.some((d) => d.word === u.word) ||
      inName(u.at, u.at + u.word.length) ||
      (!TOPS.test(u.word) &&
        !/er$/i.test(u.word) &&
        wordsOf(p.measure).some(
          (x) => x.w.length > 3 && x.w.slice(0, 4) === u.word.toLowerCase().slice(0, 4) && !["more", "less", "over"].includes(x.w.slice(0, 4)),
        ))
    )
      continue;
    const odd = unseen(t, m.ents, graph),
      s = paper ? bySource(t, u, paper, f, odd, tell) : 0,
      pace = (SIDE.get(u.word.toLowerCase()) ?? []).some(([a]) => a === "pace"),
      r =
        !(pace && (f.shape === "shares" || (f.sort !== "time" && f.sort !== "speed"))) &&
        !(f.V.flat().some((v) => v !== null && v < 0) && /^(?:least|most|less|more)$/i.test(u.word)) &&
        byRows(p, t, u, on),
      when = /^(?:before|after|first|last|up|down|over|under|above|below)$/i.test(u.word);
    tell?.(`   ${u.word} rows ${flips(p, t, u, on).join(" | ")} source ${s} unseen ${odd.join(" ")}`);
    if (r && s > -2 && (s >= 0 || !odd.length)) continue;
    if (s > 0) continue;
    if (when && s === 0) continue;
    // Where the rows would have denied it they have, and nobody has said otherwise: a reader of the graph sees which way it went.
    if (/^(?:short|length)en(?:s|ed)?$/i.test(u.word) && s === 0) continue;
    const both = claims.some((v) =>
      (SIDE.get(v.word.toLowerCase()) ?? []).some(([a, w]) => (SIDE.get(u.word.toLowerCase()) ?? []).some(([b, x]) => a === b && w !== x)),
    );
    add(
      u.word,
      s === -1 && !r && !when && !(/^(?:more|less)$/i.test(u.word) && /^\s*than\b/i.test(t.slice(u.at + u.word.length))) && odd.length === 0 && !both,
      "way",
    );
  }
  if (R)
    for (const x of t.matchAll(EQUAL)) {
      const run =
        f.shape === "lines"
          ? (rowsIn(f, m, t).length ? rowsIn(f, m, t) : f.V.map((_, i) => i)).map((i) => f.V[i]!.filter((q): q is number => q !== null))
          : [];
      if (run.length && /\b(?:by )?the same (?:amount|number|size|step)/i.test(t)) {
        if (
          run.some((q) => {
            const d = q.slice(1).map((v, k) => v - q[k]!),
              a = d.reduce((n, v) => n + v, 0) / d.length;
            return d.some((v) => Math.abs(v - a) > Math.abs(a) * 0.3);
          })
        )
          add(x[0], true, "same");
        continue;
      }
      if (
        run.length &&
        /\b(?:stay|unchanged|level|the same)/i.test(x[0]) &&
        !m.ents.some((e) => e.of === "pt") &&
        run.every((q) => Math.max(...q) - Math.min(...q) > Math.max(...q.map(Math.abs)) * 0.05)
      ) {
        add(x[0], false, "same");
        continue;
      }
      if (/^closed/i.test(x[0])) {
        if (!R.lines.some((q) => /\bclos(?:ed|es|ing) the gap\b/i.test(q.text) && !UNSURE.test(q.text))) add(x[0], false, "same");
        continue;
      }
      const l = all.find((c) => c.at <= x.index && c.at + c.s.length > x.index),
        v = (l?.rows.length ? l.rows : f.rows.map((_, i) => i)).map((i) => f.V[i]!.at(-1)).filter((q): q is number => q !== null && q !== undefined),
        lo = Math.min(...v),
        hi = Math.max(...v);
      if (v.length > 1 && hi - lo <= Math.abs(hi) * 0.03) continue;
      if (
        v.length > 1 &&
        /\b(?:even|equal|same|match)/i.test(x[0]) &&
        !m.ents.some((e) => e.of === "pt") &&
        hi - lo > Math.abs(hi) * 0.25 &&
        f.shape !== "lines"
      ) {
        add(x[0], true, "same");
        continue;
      }
      if (!R.lines.some((q) => SAMES.test(q.text) && mine.filter((w) => q.words.some((y) => is(w, y))).length > 1)) add(x[0], false, "same");
    }
  const mineRows = rowsIn(f, m, t),
    theirs = (l: Line) => [
      ...new Set(
        masked(f, l.text)
          .ents.filter((e) => e.of === "row")
          .flatMap((e) => e.ks),
      ),
    ];
  if (R)
    for (const c of t.matchAll(CAUSE)) {
      if (inName(c.index, c.index + c[0].length)) continue;
      /* A table of reasons says why by itself. */ if (
        /^because$/i.test(c[0]) &&
        /\breasons?\b/i.test(`${p.rowIs} ${p.measure} ${p.across.map((x) => x.name).join(" ")}`)
      )
        continue;
      const fam = CAUSES.find(([a]) => a.test(c[0])),
        nil = /\b(?:no|little)\b/i.test(c[0]),
        mine = content(t.slice(0, c.index) + t.slice(c.index + c[0].length));
      if (
        !R.lines.some(
          (l) =>
            (nil ? l.nil : fam?.[1].test(l.text) && !HEDGED.test(l.text)) &&
            mine.filter((w) => l.words.some((q) => is(w, q))).length >= Math.max(2, mine.length * 0.6) &&
            (!mineRows.length || mineRows.length === f.V.length || theirs(l).some((i) => mineRows.includes(i))),
        )
      )
        add(c[0], false, "cause");
    }
  // "It helped", where the write-up found nothing.
  const aid = /\b(?:help(?:ed|s)?|work(?:ed|s)|improv(?:ed|es)|hurts?)\b/i.exec(t);
  if (
    R &&
    aid &&
    !inName(aid.index, aid.index + aid[0].length) &&
    !NOTS.test(t) &&
    R.lines.some((l) => l.nil && mine.length && mine.filter((w) => l.words.some((q) => is(w, q))).length >= mine.length * 0.6)
  )
    add(aid[0], false, "cause");
  // A number that the graph doesn't hold and that its rows don't give.
  for (const [re, by, less] of PART) {
    const x = re.exec(t);
    if (!x || inName(x.index, x.index + x[0].length)) continue;
    const l = f.V.flatMap((q) =>
        f.shape === "pairs" ? [[q[0], q[1]]] : f.shape === "lines" ? q.flatMap((v, k) => q.slice(k + 1).map((z) => [v, z])) : [],
      ).concat(f.V.length < 13 ? f.V.flatMap((a) => f.V.flatMap((b) => a.map((x, k) => [x, b[k]]))) : []) as [number | null, number | null][],
      want = less && by < 0.5 ? 1 - by : by,
      over = /\b(?:more than|over|at least)\s+$/i.test(t.slice(0, x.index));
    if (
      l.some(
        ([a, b]) =>
          a &&
          b &&
          (over
            ? less
              ? b / a < want && b / a > want * 0.6
              : b / a > want && b / a < want * 1.6
            : Math.abs(b / a - want) <= want * (/\b(?:about|roughly|nearly|almost|around)\b/i.test(t) ? 0.16 : 0.08)),
      )
    )
      continue;
    if (R && R.lines.some((q) => re.test(q.text) && mine.filter((w) => q.words.some((y) => is(w, y))).length > 1)) continue;
    add(
      x[0],
      f.V.flat().some((v) => v !== null),
      "way",
    );
  }
  const gaps =
    (claims.some((u) => /(?:er|more|less|fewer)$/i.test(u.word)) ||
      /\d\S*\s+(?:[a-z%\u00b0]+\s+){0,2}(?:up|down|above|below|ahead|behind|apart)\b/i.test(t)) &&
    f.V.length <= 12
      ? f.V.flatMap((a, i) => [
          ...f.V.slice(i + 1).flatMap((b) => a.map((x, k) => (x !== null && b[k] !== null && b[k] !== undefined ? Math.abs(x - b[k]!) : -1))),
          ...(a.length > 1 && a.length < 7
            ? a.flatMap((x, k) => a.slice(k + 1).flatMap((y) => (x !== null && y !== null ? [Math.abs(y - x)] : [])))
            : []),
        ]).filter((x) => x > 0)
      : [];
  const K = reckoner(p, onIt(p), /\b(?:together|combined|in all|in total)\b/i.test(t));
  for (const w of written(t)) {
    const after = t.slice(w.end);
    if (
      !/\d/.test(w.text) ||
      m.ents.some((e) => e.at <= w.at && e.end > w.at) ||
      (w.v >= 1400 && w.v <= 2100 && !w.unit) ||
      SETTING.test(after) ||
      along(p, w, after) ||
      (/^\s*(?:of|out of|in)\s+(?:the\s+)?\d/i.test(after) &&
        new RegExp(`^\\s*(?:of|out of|in)\\s+(?:the\\s+)?${p.rows.length}\\b`, "i").test(after)) ||
      (/\b(?:of|out of)\s+(?:the\s+)?$/i.test(t.slice(0, w.at)) && w.v === p.rows.length) ||
      p.across.some((a) => written(a.name).some((q) => Math.round(q.v) === w.v)) ||
      gaps.some((g) => Math.abs(g - w.v) <= 0.5 * 10 ** -(w.text.split(".")[1]?.replace(/\D/g, "").length ?? 0) + 1e-9) ||
      K.level(w) ||
      K.worked(w, t.slice(0, w.at), after)
    )
      continue;
    add(w.text, false, paper && !w.unit && inWords(paper, w.text) ? "told" : "number");
  }
  // "3.6% on every route" is the figure of each, unless it is a bound.
  if (/\b(?:every|each|all)\b(?!\s+[\u00a3$\u20ac]?\d)/i.test(t) && !m.ents.some((e) => e.of === "row") && f.V.length > 1 && f.shape !== "lines")
    for (const w of written(t)) {
      if (
        !/[.\d]/.test(w.text) ||
        !/\d/.test(w.text) ||
        !(w.unit === "%" || /^\s?%/.test(t.slice(w.end)) || (w.unit && f.unit === w.unit)) ||
        w.v === p.limit?.v ||
        /\b(?:over|under|than|above|below|least|most|to|within|about)\s+\D{0,2}$/i.test(t.slice(0, w.at)) ||
        !/\b(?:every|each|all)\b(?!\s+[\u00a3$\u20ac]?\d)/i.test(t.slice(w.end))
      )
        continue;
      const l = f.V.map((r) => (f.shape === "pairs" && r[0] && r[1] ? [r[1], r[1] - r[0], (100 * (r[1] - r[0])) / r[0]] : [r[0]]));
      if (!l.every((v) => v.some((x) => x !== null && x !== undefined && Math.abs(Math.abs(x) - w.v) <= Math.max(0.6, w.v * 0.02))))
        add(w.text, true, "number");
    }
  const settled = claims.length > 0 && claims.every((u) => sure.has(u.at)),
    q = [...t.matchAll(WHOLE)].every(
      (x) =>
        m.ents.some((e) => e.at <= x.index && e.end > x.index) ||
        (/^both$/i.test(x[0]) && (settled || !claims.length)) ||
        borne.some(([a, b]) => x.index >= a && x.index < b),
    )
      ? null
      : wholeBorne(p, t, paper, on);
  if (q && !out.length) add(q, false, "whole");
  return out;
}
const unseen = (t: string, ents: { at: number; end: number }[], graph: Word[]): string[] => {
  let s = t;
  for (const e of ents) s = s.slice(0, e.at) + " ".repeat(e.end - e.at) + s.slice(e.end);
  return content(s)
    .filter((w) => w.n === undefined && !graph.some((g) => is(w, g)))
    .map((w) => w.w);
};
/** "Every", "both", "never": the rows would deny it if one of them went the other way, or the write-up says it in as many words. */
export function wholeBorne(p: Copied, title: string, paper: Paper | undefined, on: On): string | null {
  const t = squash(title),
    q = [...t.matchAll(WHOLE)]
      .filter((x) => !/^both$/i.test(x[0]))
      .filter((x) => !/^no$/i.test(x[0]) || !/^\s+(?:sign|clear|evidence|link)/i.test(t.slice(x.index + 2)))
      .filter((x) => {
        const after = t.slice(x.index + x[0].length);
        return (
          !(/^(?:each|every|only)$/i.test(x[0]) && /^\s+[\u00a3$\u20ac]?\d/.test(after)) &&
          !(/^only$/i.test(x[0]) && /^\s+(?:about|just|nearly|a|an|half|one|two|three|four|five|six|seven|eight|nine|ten)\b/i.test(after)) &&
          !(/^all$/i.test(x[0]) && /^\s+(?:year|day|week|term|season|night|month|summer|winter|the way|the time)\b/i.test(after)) &&
          !(/^each$/i.test(x[0]) && /^\s+other\b/i.test(after))
        );
      });
  if (!q.length || p.kind === "dates") return null;
  // "Every student", over rows that are two averages: nothing drawn is a student.
  const head = (n: string) => n.split(/\s+/).at(-1) ?? "",
    kind = wordsOf(
      [head(p.rowIs), head(p.rowsAre), head(p.acrossName ?? ""), ...p.rows.map((r) => r.name), ...p.across.map((a) => a.name)].join(" "),
    ).filter((w) => !w.small && w.n === undefined),
    noun = (x: RegExpMatchArray) => {
      const rest = wordsOf(t.slice(x.index! + x[0].length).split(/[,.;:]/)[0]!),
        from = rest.findIndex((w) => !w.small && w.n === undefined && w.w !== "one"),
        to = rest.findIndex((w, k) => k > from && (w.small || SIDE.has(w.w))),
        l = from < 0 ? [] : rest.slice(from, to < 0 ? undefined : to).filter((w) => w.n === undefined);
      return !l.length || /^(?:only|no|never|always|throughout|nothing)$/i.test(x[0]) || l.some((w) => kind.some((k) => same(k, w)));
    };
  if (q.every(noun) && wholeRead(p, t, on)) return null;
  const say = claimWords(t).flatMap((u) => SIDE.get(u.word.toLowerCase()) ?? []),
    mine = content(t),
    nouns = q.map((x) => wordsOf(t.slice(x.index! + x[0].length)).find((w) => !w.small && w.n === undefined && !EMPTY.test(w.w)));
  return paper &&
    readOf(paper).lines.some(
      (l) =>
        /\b(?:all|every|each|both|always|never|none|nobody|no|only|just|nothing|neither|throughout|whole)\b/i.test(l.text) &&
        (!say.length || l.sides.some((x) => say.some(([a, w]) => a === x.axis && w === x.way))) &&
        nouns.every((n) => !n || l.words.some((x) => is(n, x))) &&
        mine.filter((w) => l.words.some((x) => is(w, x))).length >= Math.min(2, mine.length),
    )
    ? null
    : q[0]![0];
}
export const quantified = (t: string): string[] => [...t.matchAll(WHOLE)].map((m) => m[0]);

/** What a note says of its point that neither the rows nor the write-up bears out, or null. */
export function noteUnproved(p: Copied, text: string, paper: Paper, on: On): string | null {
  const t = squash(text).replace(/[\u2018\u2019]/g, "'"),
    f = fieldOf(p);
  if (!f || p.kind === "dates") return null;
  const m = masked(f, t),
    i = on.i ?? 0,
    whole = `${p.rows[i]?.name ?? ""} ${on.j !== undefined ? (p.across[on.j]?.name ?? "") : ""} ${t}`.trim(),
    graph = [onIt(p)].flatMap(wordsOf),
    odd = unseen(t, m.ents, graph),
    R = readOf(paper),
    v = f.V[i]?.[on.j !== undefined && f.shape !== "shares" ? on.j : 0];
  for (const u of claimWords(t)) {
    if (
      (m.ents.some((e) => e.at < u.at + u.word.length && e.end > u.at) && f.V.length > 1) ||
      /^(?:before|after|first|last|over|under|up|down|above|below)$/i.test(u.word)
    )
      continue;
    const way = orient(f, u.word),
      neg = NOTS.test(t.slice(Math.max(0, u.at - 24), u.at));
    if (TOPS.test(u.word) && !neg && !some(t, f.V.length)) {
      const ok =
        furthest(p, f, i, on.j, u.word, t.slice(u.at + u.word.length)) ??
        ((f.shape === "lines" &&
          way &&
          on.j !== undefined &&
          v !== null &&
          v !== undefined &&
          f.V[i]!.every((x) => x === null || way * (v - x) >= -1e-9)) ||
          null);
      if (ok) continue;
      if (ok === false) return u.word;
      if (/^(?:best|worst)$/i.test(u.word) && !way && v !== null && v !== undefined) {
        const l = f.V.map((q) => q[on.j ?? 0]).filter((x): x is number => x !== null && x !== undefined);
        if (v === Math.max(...l) || v === Math.min(...l)) continue;
      }
    }
    const lvl = (SIDE.get(u.word.toLowerCase()) ?? []).find(([a]) => a === "level"),
      d =
        dirs(f, m.s).find((x) => u.at < x.end && u.at + u.word.length > x.at) ??
        (lvl && !TOPS.test(u.word) && !/^(?:more|less|fewer|higher|lower|bigger|smaller|larger|greater)$/i.test(u.word)
          ? { way: lvl[1] }
          : undefined),
      before =
        f.shape === "lines" && on.j
          ? f.V[i]!.slice(0, on.j).filter((x): x is number => x !== null)
          : f.shape === "pairs"
            ? f.V[i]!.slice(0, 1).filter((x): x is number => x !== null)
            : [],
      now = f.shape === "pairs" ? f.V[i]![1] : v;
    if (d && !neg && before.length && now !== null && now !== undefined && (d.way * (now - before.at(-1)!) > 0 || d.way * (now - before[0]!) > 0))
      continue;
    if (byRows(p, t, u, on)) continue;
    if (bySource(whole, { word: u.word, at: whole.length - t.length + u.at }, paper, f, odd) > 0) continue;
    return u.word;
  }
  const mine = content(t);
  for (const re of [SURE, PRAISE]) {
    const x = re.exec(t);
    if (x && !R.lines.some((l) => re.test(l.text) && !UNSURE.test(l.text) && mine.some((w) => l.words.some((q) => is(w, q))))) return x[0];
  }
  for (const c of t.matchAll(CAUSE)) {
    const fam = CAUSES.find(([a]) => a.test(c[0])),
      nil = /\b(?:no|little)\b/i.test(c[0]);
    if (
      !R.lines.some(
        (l) =>
          (nil ? l.nil : fam?.[1].test(l.text) && !HEDGED.test(l.text)) &&
          mine.filter((w) => l.words.some((q) => is(w, q))).length >= Math.min(2, mine.length),
      )
    )
      return c[0];
  }
  return null;
}
/** Words for how it was done, and the words of a write-up that say the same. */
const METHOD: [RegExp, RegExp][] = [
  [/\brandom\w*/i, /\brandom\w*/i],
  [/\bcontrol(?:led|s)?\b/i, /\bcontrol(?:led|s)?\b/i],
  [/\bblind\w*/i, /\bblind\w*/i],
  [/\bindependent\w*/i, /\bindependent\w*/i],
  [/\bcalibrat\w*/i, /\bcalibrat\w*/i],
  [/\bplacebo\b/i, /\bplacebo\b/i],
  [/\b(?:repeat\w*|again)\b/i, /\b(?:repeat\w*|again|twice|three times|\d+ (?:times|runs|trials|goes)|each|every|per)\b/i],
  [/\btwice\b/i, /\b(?:twice|two (?:times|runs|goes|tries|trials|readings|weeks|days)|2 (?:times|runs|trials)|both|repeat\w*|second)\b/i],
  [/\bsame (?:person|observer|day|time|place|batch|room|machine|weather)\b/i, /\bsame\b/i],
  [/\bpre-?registered\b/i, /\bpre-?registered\b/i],
  [/\bsignificant\w*/i, /\bsignificant\w*/i],
  [/\bnational(?:ly)?\b/i, /\bnational(?:ly)?\b/i],
  [/\bprofessional\w*|\bexperts?\b/i, /\bprofessional\w*|\bexperts?\b/i],
  [/\bsurvey\w*/i, /\bsurvey\w*|\bquestionnaire\w*|\basked\b/i],
  [/\binterview\w*/i, /\binterview\w*/i],
];
/** What a line on how it was tested claims and the write-up doesn't say: a way of testing, or a count of things it never counted. */
export function testUnproved(p: Copied, text: string, paper: Paper): string | null {
  const src = material(paper),
    t = squash(text),
    R = readOf(paper),
    said = [...R.lines.map((l) => l.text), ...paper.grids.flatMap((g) => [g.name, ...g.cells.slice(0, 3).flat()])].filter(Boolean);
  const no = (s: string, at: number) => /\b(?:not|no|never|without|n't|didn't|wasn't|weren't)\b[^,;]*$/i.test(s.slice(Math.max(0, at - 40), at));
  for (const [mine, theirs] of METHOD) {
    const x = mine.exec(t);
    if (x && /^twice$/i.test(x[0]) && p.across.length === 2) continue;
    if (x && no(t, x.index)) {
      if (
        said.some((s) => {
          const y = theirs.exec(s);
          return !!y && !no(s, y.index);
        }) &&
        !said.some((s) => {
          const y = theirs.exec(s);
          return !!y && no(s, y.index);
        })
      )
        return x[0];
      continue;
    }
    if (
      x &&
      !said.some((s) => {
        const y = theirs.exec(s);
        return !!y && !/\b(?:not|no|never|without|n't|didn't|wasn't|weren't)\b/i.test(s.slice(Math.max(0, y.index - 40), y.index));
      })
    )
      return x[0];
  }
  // "12 students": the write-up, or the graph, has twelve of them.
  const names = wordsOf(`${p.rowIs} ${p.rowsAre}`).filter((w) => !w.small);
  for (const w of written(t)) {
    if (w.unit || /^\s?(?:%|:|\.\d)/.test(t.slice(w.end)) || w.v < 2 || !Number.isInteger(w.v) || (w.v >= 1900 && w.v < 2100)) continue;
    const noun = wordsOf(t.slice(w.end).split(/[,.;:]/)[0]!)
      .filter((q) => !q.small && q.n === undefined)
      .slice(0, 2);
    if (!noun.length || (p.rows.length === w.v && noun.some((n) => names.some((k) => same(k, n))))) continue;
    // Somebody else's number: nowhere in the material, and not a count of its rows or columns. Digits are held to it already.
    if (
      /\d/.test(w.text) ||
      p.rows.length === w.v ||
      p.rows.filter((q) => q.cells.every(Boolean)).length === w.v ||
      p.across.length === w.v ||
      src.said.has(String(w.v)) ||
      src.counts.has(w.v) ||
      [...src.said.values()].some((l) => l.some((q) => q.v === w.v)) ||
      R.lines.some((l) => written(l.text).some((q) => q.v === w.v || q.v * p.rows.length === w.v || w.v * p.rows.length === q.v))
    )
      continue;
    return `${w.text} ${noun[0]!.w}`;
  }
  return null;
}
/** The graph's own names, which are the source's or have been asked about. */
const graphNames = (p: Copied): string =>
  [p.measure, p.acrossName ?? "", p.rowIs, p.rowsAre, ...p.rows.map((r) => r.name), ...p.across.map((a) => a.name)].join(" ");
/** The first word, month or number of a line that the source never says. It is only asked when the second look didn't come: then a line may say nothing in words of the answer's own. */
export function unread(p: Copied, text: string, paper: Paper): string | null {
  let t = squash(text)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\b(?:here|there)\b/gi, (w) => " ".repeat(w.length));
  const own = graphNames(p);
  for (const c of claimWords(t))
    if (wordsOf(c.word).every((w) => SIDE.has(w.w))) t = `${t.slice(0, c.at)}${" ".repeat(c.word.length)}${t.slice(c.at + c.word.length)}`;
  return unheard(t, own, paper) ?? strange(t, own, paper);
}
/** "30 desks", where the thirty are people: a count whose noun stands nowhere beside that number, in a sentence, on the graph or over a column. */
export function miscounted(p: Copied, text: string, paper: Paper): string | null {
  const src = material(paper),
    t = squash(text),
    own = wordsOf(graphNames(p));
  for (const w of written(t)) {
    if (w.unit || w.v < 2 || !Number.isInteger(w.v) || (w.v >= 1900 && w.v < 2100)) continue;
    const noun = wordsOf(t.slice(w.end).split(/[,.;:]/)[0]!)
      .filter((q) => !q.small && q.n === undefined)
      .slice(0, 2);
    if (!noun.length) continue;
    const by = (l: Word[]) => noun.some((n) => l.some((q) => is(n, q)));
    if ((p.rows.length === w.v || p.across.length === w.v) && by(own)) continue;
    if ([...src.said.values()].some((l) => l.some((q) => q.v === w.v && by(wordsOf(q.quote))))) continue;
    if (
      paper.grids.some((g) => {
        const head = g.cells[0] ?? [];
        return (
          (src.counts.has(w.v) && by(wordsOf([g.name, ...head].join(" ")))) ||
          head.some((h, c) => by(wordsOf(h)) && g.cells.slice(1).some((r) => Number((r[c] ?? "").replace(/,/g, "")) === w.v))
        );
      })
    )
      continue;
    return `${w.text} ${noun[0]!.w}`;
  }
  return null;
}
/** What the person is asked about a title nothing bears out. */
export const doubtAsked = (title: string, d: Doubted): string =>
  d.kind === "cause"
    ? `Your title says one thing brought about another: \u201c${title}\u201d. Is that what you found?`
    : `We couldn\u2019t check \u201c${d.word}\u201d in your work. Is \u201c${title}\u201d what you found?`;
