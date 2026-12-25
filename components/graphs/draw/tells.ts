import { sameWord, wordsOf, type Word } from "@/lib/graphs/alike";
import { saysNumber, SPOKEN } from "./text";

/**
 * What the words of a graph of lines ask of its picture: which line the title names first, whether it tells how a line went
 * from its start to its end, by what share the measure changed, and which steps are times with one missing between them.
 * Only words and the drawn numbers are read, so the page can do it again when it redraws.
 */

/* ---------------- the line the title names first ---------------- */

const alike = (a: Word, b: Word): boolean => (a.n !== undefined || b.n !== undefined ? a.n === b.n : sameWord(a, b) >= 0.85);
/** Held against: "less than the netting", "compared with last year", "but not the Wick". What follows is no subject. */
const AGAINST =
  /\b(?:than|against|versus|vs\.?|unlike|compared (?:with|to)|(?:instead|ahead) of|not)\s+(?:(?:to|in|on|at|for|by|with|the|a|an|our|my|its|their|those|other)\s+){0,3}$/i;
/** "Other", "All others", "The rest", "Total": a row called that is named by nothing a title says, as "every other snack" and "all year" are about something else. */
export const general = (name: string): boolean =>
  /^(?:(?:the|all|both|of|and|others?|everything|everyone|else|rest|none|totals?)\b[\s,()/]*)+$/i.test(name.trim());
/** Which of these lines the title names, each by a word that no other of them has: `first` is the one it names first, -1 where it names none, and `about` says of each whether it is more than what another is held against. Of two lines where only that one is named, the other is meant. `sure` are the ones the answer itself picks out: only of those may a word like "other" or "all" be the name. */
export function namedLines(title: string, names: readonly string[], sure: readonly string[] = []): { first: number; about: boolean[] } {
  const toks = [...title.matchAll(/\d[\d,]*(?:\.\d+)?|[\p{L}]+(?:['\u2019](?!s\b)[\p{L}]+)?/gu)].map((m) => ({ at: m.index, w: wordsOf(m[0]) })),
    W = names.map((n) => (general(n) && !sure.includes(n) ? [] : wordsOf(n).filter((w) => !w.small)));
  const at = W.map((mine, k): number[] => {
    const own = mine.filter((w) => !W.some((l, j) => j !== k && l.some((q) => alike(q, w)))),
      word = mine.find((w) => w.n === undefined);
    // "Day 1" is named by "day 1", and never by a 1 that counts something else.
    const hit = toks.map((t, i) =>
      own.some(
        (w) =>
          t.w.some((q) => alike(q, w)) && (w.n === undefined || !word || [toks[i - 1], toks[i + 1]].some((o) => o?.w.some((q) => alike(q, word)))),
      ),
    );
    // "The data book" is one mention, and stands where its first word does.
    return toks.flatMap((t, i) => (hit[i] && !hit[i - 1] ? [t.at] : []));
  });
  const free = at.map((l) => l.find((i) => !AGAINST.test(title.slice(0, i))) ?? Infinity),
    first = Math.min(...free),
    about = free.map((i) => i < Infinity);
  if (first < Infinity) return { first: free.indexOf(first), about };
  const rest = at.flatMap((l, k) => (l.length || (general(names[k]!) && !sure.includes(names[k]!)) ? [] : [k]));
  return { first: names.length === 2 && rest.length === 1 ? rest[0]! : -1, about };
}

/** Which of two lines the finding is about: the one the answer picks out, or, where it picks none or both, the one the title names first, or the one with the note. -1 where nothing says: then neither is the story. Both pictures of a project ask here, so they never pick different ones. */
export function leadLine(title: string, names: readonly string[], strong: readonly string[], on?: string): number {
  const own = names.flatMap((n, k) => (strong.includes(n) ? [k] : []));
  if (own.length === 1) return own[0]!;
  const { first } = namedLines(title, names, strong);
  return first >= 0 ? first : on ? names.indexOf(on) : -1;
}

/* ---------------- how a line went ---------------- */

const UP =
  /\b(?:rose|risen|ris(?:es?|ing)|increas(?:ed?|es|ing)|gr(?:ew|own|ows?|owing)|climb(?:ed|s|ing)?|widen(?:ed|s|ing)?|deepen(?:ed|s|ing)?|thicken(?:ed|s|ing)?|lengthen(?:ed|s|ing)?|swelled|swells|gain(?:ed|s|ing)|doubl(?:ed?|es|ing)|trebl(?:ed|es)|tripl(?:ed|es)|quadrupled|expand(?:ed|s)|soar(?:ed|s)|mounted|surg(?:ed|es)|rocket(?:ed|s)|balloon(?:ed|s)|multiplied|took off|jump(?:ed|s)(?= (?:to|from|by)\b)|(?:built|builds|picked|filled|fills|crept|creeps|went|goes|going|gone|shot|shoots) up|(?:is|are|was|were) up)\b/gi;
const DOWN =
  /\b(?:fell|fall(?:s|en|ing)?|dropp(?:ed|ing)|drops?|decreas(?:ed?|es|ing)|declin(?:ed?|es|ing)|shr(?:ank|unk|inks?|inking)|narrow(?:ed|s|ing)|lost|los(?:es?|ing)|thin(?:ned|s|ning)|halv(?:ed|es|ing)|dwindl(?:ed|es)|sank|sinks|emptied|collaps(?:ed|es)|plung(?:ed|es)|slumped|slid|receded|ebbed|plummet(?:ed|s)|tumbl(?:ed|es)|retreat(?:ed|s)|eased|slipp(?:ed|ing)(?= (?:to|from|by|back|away)\b)|(?:tailed|died|dropped|wore) (?:off|away)|cut(?= (?:by|to|from|down)\b)|(?:went|goes|going|gone|came|comes) down|(?:is|are|was|were) down)\b/gi;
/** It changed, and only the measure can say which way the number went. */
const EITHER =
  /\b(?:chang(?:ed|es)|improv(?:ed|es|ing)|worsen(?:ed|s|ing)|cool(?:ed|s)|warm(?:ed|s)|heated|brighten(?:ed|s|ing)|dimm(?:ed|ing)|dims|fad(?:ed|es|ing)|slow(?:ed|s)(?: down)?|(?:sped|speeds?|speeded) up|quicken(?:ed|s)|soften(?:ed|s)|harden(?:ed|s)|weaken(?:ed|s)|strengthen(?:ed|s)|dried (?:up|out)|recover(?:ed|s)|caught up|c(?:a|o)mes? back|returned|disappeared|vanished|(?:stopped|stops|started|starts|began|begins|gave up|gives up|kept|keeps|quit) [a-z]+ing)\b/gi;
const PAIRS = [
  /\b(?:bright|warm|heat|hott|quick|sped|speed|strong|strength|hard|recover|loud|deep|wett|thick|improv|bett)/i,
  /\b(?:fad|dim|dark|cool|cold|slow|weak|soft|quiet|shallow|dri|thin|worse)/i,
] as const;
/** What one thing did to the measure. Between two lines that holds one against the other, so it only tells how a line on its own went. */
const MADE: [RegExp, 1 | -1][] = [
  [/\b(?:raised|raises|boost(?:ed|s)|lifted|lifts)\b/gi, 1],
  [/\b(?:reduc(?:ed|es)|lower(?:ed|s)|cuts?)\b/gi, -1],
];
/** "Quieter", "less often", "more slowly". */
const COMPARED =
    /\b(?:(?:more|less|fewer)(?=\s)|(?:small|low|high|bigg|larg|great|long|short|quiet|loud|light|heavi|round|smooth|rough|warm|cool|cold|hott|wett|dri|thick|thinn|wid|narrow|deep|shallow|tall|quick|fast|slow|soon|lat|earli|old|young|rich|poor|rar|common|clean|dirti|clear|light|dark|bright|steep|flatt|strong|weak|hard|soft|saf|near|clos|furth|farth|busi|empti|full|dens|cheap|dear|bett|wors|happi|calm|tid|sharp|bright|likeli)er|worse|better)\b/gi,
  OPENS = /^\s*(?:the\s+)?(?:more|less|fewer|[a-z]{2,}er)\s+[\p{L}]+/iu;
const GOT =
  /\b(?:get(?:s|ting)?|got|becomes?|became|becoming|grew|grows?|growing|turn(?:ed|s))\s+(?:(?:even|much|slightly|steadily|gradually|slowly|a (?:little|bit|lot)|far|still|ever)\s+){0,2}$/i;
/** The words that run along a line: "with depth", "as the town grew", "every week", "from west to east". */
const ALONG =
  /\b(?:as (?:the |it |they |we |you |I |his |her |their |its |more |less )?[\p{L}]+|with (?:each|every|more|less|distance|depth|height|age|time|size|speed|heat|warmth|length|weight|practice|income|latitude|altitude)|(?:every|each) (?:\d+ |other )?[\p{L}\d]+|(?:day|week|month|year|term|hour|step|race|lap|night|season) (?:by|after|on) (?:day|week|month|year|term|hour|step|race|lap|night|season)|from \S[^,;]*? to|(?:over|through|throughout|across|during|along|up|down) (?:the|a|an|one|two|three|four|five|six|seven|eight|nine|ten|\d+)|steadily|gradually|all (?:the way|day|week|month|year|term|summer|winter|spring|autumn)|the (?:further|farther|longer|more|deeper|higher|closer|nearer|older|hotter|colder))\b/iu;
/** Steps that come one after another, in time or by count. */
const STEP =
  "(?:second|minute|hour|day|night|morning|evening|weekend|week|fortnight|month|term|quarter|season|spring|summer|autumn|winter|year|decade|century|census|race|match|game|lap|round|session|lesson|stage|step|cycle|charge|wash|visit)";
/** "Every month", "with each wall", "week by week": a step at a time, so what is compared is each step with the one before it. "Every dog barked less" and "less in every garden" are about dogs and gardens, and "every lap was slower with the pack on" holds two lines against each other lap by lap. */
const STEPWISE = new RegExp(
  `(?<!\\b(?:in|at|on|for|to|from|of|by|near|under|over) )\\b(?:(?:every|each) (?:\\d+ |few )?${STEP}s?(?![ ](?:was|were|is|are|had|has|took|takes|ran|came|stayed|needed|gave|used)\\b)|(?:every|each|with (?:every|each)) (?:extra|passing|added|further) [\\p{L}]+|with (?:every|each) (?!of\\b)[\\p{L}]+|${STEP} (?:by|after|on) ${STEP})\\b`,
  "iu",
);
/** "Every week was quieter than the last". */
const THAN_LAST = /\bthan (?:(?:in|on|at) )?(?:the )?(?:last|previous|(?:one |[a-z]+ )before)\b/i;
const POINT =
  /\b(?:peak(?:ed|s)?|spik(?:ed|es?)|topped out|bottomed out|broke even|breaks even|cross(?:ed|es)|pass(?:ed|es)|overt(?:ook|akes)|(?:went|goes) (?:over|under|past|below|above)|hit|record|(?!(?:for|mod|hon|pr|w|r|t|ch|arr|requ|int|gu|inv|ti|n|cr|qu|inter|manif|harv|prot|cont|cong|forec)est\b)[a-z]{2,}est\b|(?:the|at (?:its|their)) (?:most|least|best|worst))\b/i;
export type Tale = {
  /** It tells how a line went along its steps. */ run: boolean;
  /** The way the number went, where the word says it: up or down. 0 where only the measure can say. */ way: 1 | -1 | 0;
  /** One way and then the other. */ turn: boolean;
  /** It is about one point of the line. */ point: boolean;
};
/** Whether a title tells how a line went from its start to its end: "fell", "narrows with distance", "got quieter every week", "stopped avoiding". "Made day 1 longer" holds one line against another, and "peaked in June" is about a point. `names` are the lines' own, `measure` what the scale says. */
export function tells(title: string, names: readonly string[] = [], measure = ""): Tale {
  type Sign = { at: number; end: number; way: 1 | -1 | 0; w: string; /** A comparison: "quieter", "more slowly". */ than?: boolean };
  const signs: Sign[] = [],
    add = (re: RegExp, way: 1 | -1 | 0) => {
      for (const m of title.matchAll(re)) signs.push({ at: m.index, end: m.index + m[0].length, way, w: m[0] });
    },
    after = (s: { end: number }) => title.slice(s.end),
    before = (s: { at: number }) => title.slice(0, s.at);
  add(UP, 1);
  add(DOWN, -1);
  add(EITHER, 0);
  if (names.length < 2) for (const [re, way] of MADE) add(re, way);
  for (let i = signs.length - 1; i >= 0; i--) {
    const s = signs[i]!;
    // "The biggest drop", "a rise of 2", "fell asleep" and "the fading limit" are things, or something else that happened.
    if (
      (/^(?:rises?|falls?|drops?|gains?|loses?|fades?|cuts?|grow|climb|increases?|decreases?|declines?|change)$/i.test(s.w) &&
        /(?:\b(?:the|a|an|its|each|every|this|that|no|biggest|largest|sharpest|small|big|sharp|only|to|didn['\u2019]t|not)\s+|\d\s+|°\w\s+)$/i.test(
          before(s),
        )) ||
      /^\s+(?:asleep|apart|ill|behind|short of|out of|in love|property|for it)\b/i.test(after(s)) ||
      (/^\w+ing$/i.test(s.w) &&
        !/\b(?:is|are|was|were|been|kept|keeps|still|not|started|starts|began|begins|stopped|stops)\s+(?:[a-z]+ly\s+)?$/i.test(before(s)))
    )
      signs.splice(i, 1);
  }
  const own = names.flatMap(wordsOf),
    base = (w: string) => w.toLowerCase().replace(/i?er$/, ""),
    opened = OPENS.exec(title);
  for (const m of title.matchAll(COMPARED)) {
    const s = { at: m.index, end: m.index + m[0].length, w: m[0] },
      w = m[0].toLowerCase(),
      got = GOT.test(before(s));
    // "No longer", "two weeks later" and "less than the netting" say nothing of which way a line went.
    if (
      /\b(?:no|any|sooner or)\s+$/i.test(before(s)) ||
      (/^(?:later|earlier|sooner)$/.test(w) && /\b(?:day|week|month|year|hour|minute|second|term|night)s?\s+$/i.test(before(s))) ||
      (/^[^,;]*?\bthan\b/i.test(after(s)) && !THAN_LAST.test(after(s)))
    )
      continue;
    // "Longer rests" where the lines are a short rest and a long one holds one line against another.
    if (names.length > 1 && own.some((q) => q.n === undefined && q.w.length > 2 && base(w).startsWith(q.w.slice(0, Math.max(3, q.w.length - 1)))))
      return { run: false, way: 0, turn: false, point: POINT.test(title) };
    // "Longer alcohols gave out more heat": the comparison that opens a title is what runs along the bottom, and the next one is what came of it. "Fewer apprentices finished each decade" has no next one, and is itself how the line went.
    const steps = STEPWISE.test(title) || THAN_LAST.test(after(s)),
      alone = steps && /^(?:more|less|fewer)$/.test(w) && [...title.matchAll(COMPARED)].length === 1,
      opens = !!opened && s.at < opened[0].length && !got && !alone;
    if (opens || !(got || opened || steps || (names.length < 2 && ALONG.test(title)))) continue;
    signs.push({
      ...s,
      than: true,
      way: /^\s+(?:[a-z]+(?:ed|ful|ous|ive|able|ible|ant|ent|ly|al|ic)\b|often\b)/i.test(after(s))
        ? 0
        : /^(?:more|higher|bigger|larger|greater)$/.test(w)
          ? 1
          : /^(?:less|fewer|lower|smaller)$/.test(w)
            ? -1
            : 0,
    });
  }
  // "Grew quieter" is the quieter, and "grew tallest" is about the end.
  const l = signs
    .sort((a, b) => a.at - b.at || b.end - a.end)
    .filter(
      (s, i, a) =>
        !(/^gr[eo]w/i.test(s.w) && a.some((o) => o.than && o.at > s.end && GOT.test(title.slice(s.at, o.at)))) &&
        !(/^gr[eo]w/i.test(s.w) && /^\s+(?:the\s+)?[a-z]+(?:est|er than)\b/i.test(after(s))) &&
        !a.slice(0, i).some((o) => s.at < o.end),
    );
  const first = l[0];
  if (!first) return { run: false, way: 0, turn: false, point: POINT.test(title) };
  // "Lost more each week" is one change that grew, not a loss and then a gain, and only the measure can say which way its number went.
  const more = (s: Sign) => !!s.than && s.way !== 0 && /^\s+(?:(?:even|much|far|slightly|[a-z]+ly)\s+)*$/i.test(title.slice(first.end, s.at)),
    other = l
      .slice(1)
      .find(
        (s) =>
          !more(s) &&
          !/\b(?:as|while|whereas|when|with|but|though|although|once|if)\b/i.test(title.slice(first.end, s.at)) &&
          (first.way * s.way < 0 || (first.way === 0 && s.way === 0 && PAIRS.some((p, i) => p.test(first.w) && PAIRS[1 - i]!.test(s.w)))),
      );
  // Where the scale is itself of a loss or a gain, "lost" says nothing of which way its number went.
  const loss = /\b(?:los(?:s|t|ses)|fall|drop|decrease|reduction|gain(?:ed)?|rise|increase|change|difference)\b/i.test(measure);
  return { run: true, way: loss || l.slice(1).some(more) ? 0 : first.way, turn: !!other, point: POINT.test(title) };
}

/** A limit in the words, "within the 40 dB limit" or "under 8". A length of time is none: "over 10 weeks". */
const LIMITED =
  /\b(?:limits?|targets?|thresholds?|goals?|budgets?|standards?|guidelines?|pass mark)\b|\b(?:under|below|above|over|past|beyond|within) [\u00a3$\u20ac]?(?=\d)(?!\d[\d.,]* ?(?:seconds?|minutes?|hours?|days?|nights?|weeks?|months?|terms?|seasons?|years?|decades?)\b)/i;
/** One step or a few of them, counted off: "the third lap", "one wet week", "the first two weeks". */
const COUNTED = new RegExp(
  `\\b(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\\d+(?:st|nd|rd|th)|final|opening|middle|one|only|single|lone|same)(?: [\\p{L}\\d]+)? ${STEP}s?\\b`,
  "iu",
);
/** Something that happened on the way, or a line that went nowhere: "dipped when the road shut", "swung with the weather". */
const MIDWAY =
  /\b(?:dip(?:ped|s)?|blips?|bumps?|wobbl(?:ed?|es|ing)|stall(?:ed|s)|paus(?:ed|es)|plateau(?:ed|s)?|levell?(?:ed|s) off|settled|turn(?:ed|s|ing)|reach(?:ed|es)|jolt(?:ed|s)?|interrupt(?:ed|s)?|until|half ?way|midway|sw[iu]ngs?|up and down|bounced|zigzag(?:ged|s)?|first time|(?:begun|began|begins|started|starts|starting) to|recently|lately)\b/i;
/** A time between the first step and the last: "since 2022" on a line from 2016 to 2024, "after 9:30". */
const onTheWay = (title: string, steps: readonly string[]): boolean => {
  const year = (t: string | undefined) => Number(/^\D{0,8}(\d{4})(?!\d)/.exec(t ?? "")?.[1] ?? 0),
    a = year(steps[0]),
    b = year(steps.at(-1)),
    low = title.toLowerCase();
  return (
    (a >= 1000 &&
      b > a &&
      b <= 2100 &&
      [...title.matchAll(/(?<![\d.,\u00a3$\u20ac])\d{4}(?![\d%]|[.,]\d)/g)].some((m) => Number(m[0]) > a && Number(m[0]) < b)) ||
    steps.slice(1, -1).some((l) => l.trim().length > 2 && /[^\d.,\s]/.test(l) && low.includes(l.trim().toLowerCase()))
  );
};
/** Words that only name what is drawn, as the engine's own titles do where the one given is refused: "Seats in the hall by year". */
const onlyNames = (title: string, names: readonly string[]): boolean => {
  const W = names.flatMap(wordsOf);
  return wordsOf(title).every((w) => !!w.small || W.some((q) => alike(q, w)));
};
/**
 * What the title of a graph of one line tells. No list holds every verb: "Mills shut after the canal came" is as much about the whole of its line as
 * "Mills fell" is. So a title that says something, and names no limit, no step and nothing on the way, is about the line from its start to its end, as
 * long as it ended well away from where it began: half as far as from its lowest to its highest, or more. `v` are the line's numbers in order, `steps` what
 * stands under them, `names` what the measure, the axis and the line are called, `limit` the drawn limit's name, and `past` says that the finding is over it.
 */
export function tellsOne(
  title: string,
  measure: string,
  v: readonly number[],
  o: { steps?: readonly string[]; names?: readonly string[]; limit?: string; past?: boolean } = {},
): Tale {
  const t = tells(title, [], measure),
    steps = o.steps ?? [],
    far = Math.max(...v) - Math.min(...v);
  if (t.run || t.point || o.past || v.length < 2 || !far || Math.abs(v.at(-1)! - v[0]!) < far / 2) return t;
  return LIMITED.test(title) ||
    COUNTED.test(title) ||
    MIDWAY.test(title) ||
    (o.limit?.match(/\p{L}{4,}/gu) ?? []).some((w) => title.toLowerCase().includes(w.toLowerCase())) ||
    onTheWay(title, steps) ||
    onlyNames(title, [measure, ...(o.names ?? []), ...steps.slice(0, 1), ...steps.slice(-1)])
    ? t
    : { ...t, run: true, way: 0 };
}

/* ---------------- the step a title is about ---------------- */

const NOON = /^(?:12(?:[:.]00)?(?: ?(?:pm|noon|midday))|12[:.]00|noon|midday)$/i,
  MIDNIGHT = /^(?:0?0[:.]00|24[:.]00|12(?:[:.]00)? ?(?:am|midnight)|midnight)$/i,
  NTH = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"],
  esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** What one step is called where it is a word of another kind: "km1" is a kilometre. */
const LONG: Record<string, string> = {
  km: "kilomet(?:re|er)",
  m: "met(?:re|er)",
  mi: "mile",
  hr: "hour",
  h: "hour",
  min: "minute",
  wk: "week",
  yr: "year",
};
/**
 * The steps a title names by what the axis is called, by the clock or by their place: "at pH 7", "at a pH of 7", "at k = 5", "at noon", "the first
 * kilometre", "ages 20 to 24". What a line starts from is named to say where it began, and is not what the title is about.
 */
export function stepsNamed(title: string, steps: readonly string[], axis: string): number[] {
  const t = title.toLowerCase().replace(/[\u2013\u2014]/g, "-"),
    at = (re: string) =>
      [...t.matchAll(new RegExp(re, "g"))].some(
        (m) => !/\b(?:from|since|after|before|until|between|than|past|beyond) (?:(?:a|an|the|my|our) )?$/.test(t.slice(0, m.index)),
      );
  const name = axis
      .toLowerCase()
      .replace(/[,(].*$/, "")
      .trim(),
    own = /^[a-z]{1,2}$/.test(name) ? [name] : [],
    heads = steps.map((s) => /^([a-z]+)[\s.]*(?=\d)/i.exec(s.trim())?.[1]?.toLowerCase() ?? ""),
    stem = heads[0] && heads.every((h) => h === heads[0]) ? heads[0] : "",
    ages = /^(?:ages?|aged)\b/.test(name);
  const words = [...new Set([stem, ...(name.split(/\s+/).length === 1 ? [name] : [])])]
    .filter((w) => w && !/^(?:time|date|order|position)s?$/.test(w))
    .map((w) => LONG[w] ?? esc(w.replace(/s$/, "")));
  return steps.flatMap((s, j) => {
    const l = s
        .trim()
        .toLowerCase()
        .replace(/[\u2013\u2014]/g, "-"),
      n = l.replace(/^[a-z]+[\s.]*(?=\d)/, ""),
      range = /^(\d+) ?(?:-|to) ?(\d+)$/.exec(n),
      k = Number(n);
    if (own.some((w) => /^-?\d/.test(n) && at(`(?<![a-z0-9])${w}(?: (?:of|is|was)|s)? ?(?:= ?)?${esc(n)}(?![\\d.,]*\\d)`))) return [j];
    if ((NOON.test(l) && at("\\b(?:noon|midday)\\b(?![ ]and )") && !/\bafternoon\b/.test(l)) || (MIDNIGHT.test(l) && at("\\bmidnight\\b")))
      return [j];
    if (
      range &&
      (at(`\\b(?:${ages ? "ages?|aged" : words.join("|") || "-"})s? ${range[1]} ?(?:-|to) ?${range[2]}(?!\\d)`) ||
        (ages && at(`(?<!\\d)${range[1]} ?(?:-|to) ?${range[2]}[- ]year[- ]olds?\\b`)))
    )
      return [j];
    const place = !words.length
      ? ""
      : [
          Number.isInteger(k) && steps.every((o) => /\d$/.test(o)) ? (NTH[k - 1] ?? "") : !stem ? "" : (NTH[j] ?? ""),
          j === steps.length - 1 ? "(?:(?:the|my|our|its|their|her|his) (?:very )?last|final)" : "",
          j === 0 ? "first" : "",
        ]
          .filter(Boolean)
          .join("|");
    return place && at(`\\b(?:${place}) (?:${words.join("|")})\\b`) ? [j] : [];
  });
}
const RATE = /\b(?:speed|rate|pace|velocity|frequency|per)\b|\/(?:s|min|h|hr)\b/i,
  CLOCKED = /\b(?:times?|(?:milli)?seconds?|minutes?|hours?|duration|s|secs?|mins?|ms|hrs?)\b/i,
  FEWER =
    /\b(?:visit|people|person|passenger|customer|sale|order|trip|footfall|car|vehicle|loan|booking|journey|call|rider|user|noise|sound|decibel)|\bdB\b/i;
/** What a superlative ranks, high and low, where the word alone doesn't say that it is the drawn measure: the hottest day is the top of a temperature and of nothing else. */
const RANKED: [high: RegExp, low: RegExp, of: RegExp, not?: RegExp][] = [
  [/\bslowest\b/i, /\b(?:fastest|quickest)\b/i, CLOCKED, RATE],
  [/\b(?:fastest|quickest)\b/i, /\bslowest\b/i, RATE],
  [/\blongest\b/i, /\bshortest\b/i, /\b(?:times?|lengths?|duration|distance|seconds?|minutes?|hours?|days?)\b/i, RATE],
  [/\b(?:hottest|warmest)\b/i, /\b(?:coldest|coolest)\b/i, /\btemp|\u00b0/i],
  [/\bwettest\b/i, /\bdriest\b/i, /\brain|\bmoisture/i],
  [/\bheaviest\b/i, /\blightest\b/i, /\b(?:weight|mass|kg|g)\b/i],
  [/\btallest\b/i, /\bshortest\b/i, /\bheight/i],
  [/\b(?:dearest|most expensive)\b/i, /\b(?:cheapest|least expensive)\b/i, /\b(?:price|cost|fare|rent)/i],
  [/\bbusiest\b/i, /\bquietest\b/i, FEWER],
  [/\bloudest\b/i, /\bquietest\b/i, /\b(?:noise|sound|decibel|loudness)|\bdB\b/i],
];
export const SUPER =
  /\b(?:highest|lowest|fewest|peak(?:s|ed)?|the (?:most|least)|(?:most|least)(?= (?:in|at|on|when|around|during|by|after|with|often|popular|common)\b|$)|best|worst|fastest|quickest|slowest|longest|shortest|hottest|warmest|coldest|coolest|wettest|driest|heaviest|lightest|tallest|dearest|cheapest|busiest|quietest|loudest|biggest|largest|smallest|strongest|weakest|steepest|sharpest)\b/i;
/** "Not the fastest", "the second highest", "grew fastest", "the biggest drop", "the highest of the three", "the most accurate": something else than the top or the foot of this line. */
export const OTHER =
  /\b(?:not|never|no|neither|nearly|almost|second|third|next|\w+n['\u2019]t)\b|\b(?:gr[eo]w\w*|r[io]se\w*|f[ea]ll\w*|climb\w*|dropp?\w*|improv\w*|chang\w*|declin\w*)\b[^,;]*\b(?:fastest|quickest|slowest|most|least|sharpest|steepest)\b|\b(?:\w+est|most|least) (?:\w+ )?(?:rise|fall|drop|jump|change|growth|gain|loss|increase|decrease|decline)\b|\b(?:highest|lowest|most|least|best|worst) of (?:the|all|both|any)\b|\b(?:most|least) (?!expensive|popular|common)\w+(?:ate|ive|ful|al|ous|ant|ent|able|ible|ic|ing|ed|ult)\b/i;
/**
 * Where a title has a superlative: the step of the line's highest or lowest point, -1 where the words don't settle which that is, and null where they hold
 * no superlative of a point at all. `v` are the line's numbers in order.
 */
export function topStep(title: string, measure: string, v: readonly (number | null)[]): number | null {
  const t = title
    .replace(
      /\bat (?:the )?(?:least|most|best|worst)\b|\b(?:after|since|from|before|past|off)[ -](?:(?:its|the|their|a) )?(?:peak|highest|lowest)\b/gi,
      " ",
    )
    .trim();
  if (!SUPER.test(t)) return null;
  if (OTHER.test(t)) return -1;
  const ways = new Set<number>();
  if (/\b(?:highest|peak(?:s|ed)?|most)\b(?![ ]expensive)/i.test(t)) ways.add(1);
  if (/\b(?:lowest|fewest|least)\b(?![ ]expensive)/i.test(t)) ways.add(-1);
  if (!ways.size)
    for (const [high, low, of, not] of RANKED)
      if (of.test(measure) && !not?.test(measure)) {
        if (high.test(t)) ways.add(1);
        if (low.test(t)) ways.add(-1);
      }
  if (ways.size !== 1) return -1;
  const own = v.filter((x): x is number => x !== null),
    top = ways.has(1) ? Math.max(...own) : Math.min(...own);
  return own.filter((x) => x === top).length === 1 ? v.indexOf(top) : -1;
}

/* ---------------- a share of what there was ---------------- */

const PARTS: [RegExp, number][] = [
  [/\bthree[- ]quarters\b/i, 3 / 4],
  [/\btwo[- ]thirds\b/i, 2 / 3],
  [/\bfour[- ]fifths\b/i, 4 / 5],
  [/\bthree[- ]fifths\b/i, 3 / 5],
  [/\btwo[- ]fifths\b/i, 2 / 5],
  [/\b(?:a|one)[- ]half\b|\bhalf\b/i, 1 / 2],
  [/\b(?:a|one)[- ]third\b/i, 1 / 3],
  [/\b(?:a|one)[- ]quarter\b/i, 1 / 4],
  [/\b(?:a|one)[- ]fifth\b/i, 1 / 5],
  [/\b(?:a|one)[- ]sixth\b/i, 1 / 6],
  [/\b(?:a|one)[- ]tenth\b/i, 1 / 10],
];
const TIMES: [RegExp, number][] = [
  [/\bhalv(?:ed|es|ing)\b/i, 1 / 2],
  [/\bdoubl(?:ed|es|ing)\b|\btwice (?:as|the)\b|\btwofold\b/i, 2],
  [/\b(?:trebl|tripl)(?:ed|es|ing)\b|\bthree times (?:as|the|more|higher|what|its)\b|\bthreefold\b/i, 3],
  [/\bquadrupl(?:ed|es|ing)\b|\bfour times (?:as|the|more|higher|what|its)\b|\bfourfold\b/i, 4],
  [/\bfive times (?:as|the|more|higher|what|its)\b|\bfivefold\b/i, 5],
  [/\bten times (?:as|the|more|higher|what|its)\b|\btenfold\b/i, 10],
];
/**
 * By how many times the words say the drawn measure changed: 0.79 for "lost 21%", 0.5 for "halved", 2 for "doubled", with how near a number has to
 * come to be meant. A share of people, or how often something was done, matches nothing that is drawn, and `shares` holds each against the lines.
 */
export function sharesSaid(
  text: string,
  percent = false,
  /** Hundredths that are a step or a limit, and no share of anything. */ steps: readonly number[] = [],
): { k: number; near: number }[] {
  const out: { k: number; near: number }[] = [],
    both = (part: number, near: number) => {
      out.push({ k: 1 - part, near }, { k: 1 + part, near }, { k: part, near });
    };
  for (const [re, k] of TIMES) {
    const m = re.exec(text);
    if (!m) continue;
    out.push({ k, near: k * 0.16 });
    if (/\b(?:more than|over|at least)\s+$/i.test(text.slice(0, m.index))) out.push({ k: k < 1 ? k * 0.75 : k * 1.25, near: k * 0.25 });
  }
  for (const [re, p] of PARTS) if (re.test(text)) both(p, Math.max(0.03, p * 0.14));
  // On a scale that is itself in hundredths, "up 12%" may be points as well, and can't be told.
  if (!percent) for (const f of hundredths(text)) if (!steps.includes(f.v)) both(f.v / 100, f.near);
  return out;
}
/** A number as it is typed, and how near another has to come to be the one that is meant. */
type Figure = { at: number; end: number; said: string; v: number; near: number };
/** "21%" and "7.5 per cent", each with its place in the words. */
const hundredths = (text: string): Figure[] =>
  [...text.matchAll(/(\d+(?:\.\d+)?)\s?(?:%|per ?cent\b)/gi)]
    .map((m) => ({ at: m.index, end: m.index + m[0].length, said: m[0], v: Number(m[1]), near: m[1]!.includes(".") ? 0.0011 : 0.0061 }))
    .filter((f) => f.v > 0 && f.v < 1000);
/** Whether one of those shares is how far a drawn line went, or how far apart two of them stand at a step: the first number against the last, the largest or the smallest. */
export function shares(said: readonly { k: number; near: number }[], lines: readonly (readonly { x: number; v: number }[])[]): boolean {
  if (!said.length) return false;
  const pairs: [number, number][] = [];
  for (const l of lines) {
    const v = l.map((q) => q.v);
    if (v.length < 2) continue;
    const a = v[0]!,
      b = v.at(-1)!,
      lo = Math.min(...v),
      hi = Math.max(...v);
    pairs.push([a, b], [a, lo], [a, hi], [hi, b], [lo, b]);
  }
  for (const [i, l] of lines.entries())
    for (const o of lines.slice(i + 1))
      for (const x of [l.at(-1)?.x, l[0]?.x]) {
        const p = l.find((q) => q.x === x)?.v,
          q = o.find((r) => r.x === x)?.v;
        if (p !== undefined && q !== undefined) pairs.push([p, q], [q, p]);
      }
  return pairs.some(([a, b]) => a > 0 && b > 0 && a !== b && said.some((s) => Math.abs(b / a - s.k) <= s.near));
}
/** A share of the number that shows on a scale from nothing: a third of it gone or more, or a third as much again. */
export const large = (k: number): boolean => k < 0.673 || k > 1.327;
/** Numbers told against a start that is called 100, "Rent, 2015 = 100". Its nothing is no amount of anything, and 100 is where everybody starts. */
export const indexed = (name: string, lines: readonly (readonly number[])[], unit = ""): boolean =>
  /\bind(?:ex(?![ ]finger)|exed|ices)\b|=\s?100\b/i.test(name) || (unit !== "%" && lines.length > 1 && lines.every((l) => l[0] === 100));
/** Nothing on this scale is no amount of it: a temperature in °C, a year, a time of day, a pH. */
export const noZero = (name: string, unit = ""): boolean =>
  /^°|°[CF]\b|^(?:deg(?:rees?)? ?)?[CF]$/.test(unit.trim()) ||
  /°[CF]\b|\bdegrees? (?:celsius|fahrenheit|c|f)\b|\btemperatures?\b(?!.*\b(?:rise|change|difference|gained|lost)\b)|\bp\.?H\b|^(?:(?:mean|median|average|typical) )?(?:year|date)\b|\b(?:year (?:of|when|in which|built|opened)|time of day|clock time|bedtime|start(?:ing)? time|finish(?:ing)? time|birth year|magnitude|decibels?|dB(?:A)?|rank|position|place)\b/i.test(
    name,
  ) ||
  /^(?:dB|pH)/.test(unit.trim());

/* ---------------- a number the title works out ---------------- */

/** Two numbers a picture prints, the second told against the first: the ends of a line, the two readings of a row, two averages, two rows. */
export type Both = {
  a: number;
  b: number;
  /** As the picture prints them. */ ta: string;
  tb: string;
  /** Two things side by side, and no before and after: either may be told against the other. */ either?: boolean;
  /** The one of them that is picked out. */ hot?: "a" | "b";
  /** There are more than these two to be told against, so it says which: "45% less than 40". */ which?: boolean;
  /** Drawn as well, but not what the title is about: where this one fits too, nobody can tell which is meant. */ aside?: boolean;
};
export type Worked = {
  /** Which of the pairs the title's number comes from. */ pair: number;
  /** Which of its two numbers it is told of, and stands beside. */ at: "a" | "b";
  /** "21% less", "64% of 250", "9 s more". */ text: string;
};
type Way = "less" | "more" | "of";
/** "By nearly", "to only": what may stand between a word and its number. */
const NEARLY = "(?:(?:a|an|another|about|around|nearly|almost|roughly|some|just|only|over|under|barely|an? extra|more than|less than|up to)\\s+)*";
/** The number after the figure is smaller, or larger. "Fell 35% over the winter" and "ran 9% under the river" say neither. */
const ON =
    "(?:\\s*(?:[,;:.)!?]|$)|\\s+(?:on|from|against|with|after|before|in|by|at|when|once|since|this|last|over|overall|compared|than|and|but|while)\\b)",
  LOWER = new RegExp(
    `^\\s+(?:(?:less|fewer|lower|smaller|(?:drop|fall|cut|loss|decline|decrease|reduction|saving|dip)s?)\\b|(?:down|off)(?=${ON}))`,
    "i",
  ),
  HIGHER = new RegExp(
    `^\\s+(?:(?:more|higher|larger|bigger|greater|extra|(?:rise|increase|jump|gain|growth|climb|lift|boost)s?)\\b|up(?=${ON}))`,
    "i",
  );
const COMPARES = new RegExp(`^\\s+(?:${COMPARED.source}|(?:gap|difference|change)\\b)`, "i");
/** Nothing that is counted follows the figure: the words go on, or end. "15% sugar" is a kind of drink. */
const LOOSE =
  /^(?:\s*[,;:.)!?\u2013\u2014]|\s*$|\s+(?:in|on|at|by|to|from|after|before|during|over|under|across|through|throughout|within|when|while|whereas|once|if|with|without|for|than|against|between|and|or|but|as|this|last|next|overall|again|further|left|back|so|still|compared|versus|vs|despite|because|since|until|which|apart|away|quite|on average)\b)/i;
/** What was given up is what the second number is short of: "lost 21% of its". What was kept or given back is the second number itself. */
const SHORT =
  /\b(?:los(?:t|es?|ing)|shed(?:s|ding)?|cut(?:s|ting)?|sav(?:ed?|es|ing)|dropp?(?:ed|s|ing)?|wast(?:ed?|es|ing)|leak(?:ed|s|ing)?|miss(?:ed|es|ing)|spill(?:ed|s)|spilt|burn(?:ed|t|s)|used up|g(?:ave|ives?) up|knock(?:ed|s) off|t(?:ook|akes?) off|tak(?:en|ing) off|trimm(?:ed|ing)|trims|shav(?:ed|es|ing)|slash(?:ed|es|ing))\b/gi;
const ADDS = /\b(?:add(?:ed|s|ing)?|lifts?|boosts?|more|higher|larger|bigger|greater|extra|upped)\b/gi,
  TAKES = /\b(?:less|fewer|lower|smaller|short(?:ened|ens))\b/gi;
/** Which way the last word of change before the figure says its number went. */
function wayBefore(words: string): 1 | -1 | 0 {
  let at = -1,
    way: 1 | -1 | 0 = 0;
  for (const [re, w] of [[UP, 1], [DOWN, -1], ...MADE, [SHORT, -1], [ADDS, 1], [TAKES, -1]] as const)
    for (const m of words.matchAll(re))
      if (m.index >= at) {
        at = m.index;
        way = w;
      }
  return way;
}
/** What the title's words let a figure be of the number it is told of: so much less, so much more, or a part of the other. The likeliest is first, and there are none where it is about something else. */
function ways(title: string, f: Figure, known: (w: string) => boolean): Way[] {
  const after = title.slice(f.end),
    before = title
      .slice(0, f.at)
      .split(/[,;:]\s|\s(?:but|while|whereas|though|although)\s/i)
      .at(-1)!,
    to = new RegExp(`\\bto\\s+${NEARLY}$`, "i").test(before);
  // "5% a week" is so much each time, and no change from the first to the last.
  if (/^\s+(?:a|an|each|every|per)\b/i.test(after)) return [];
  const of = /^\s+of\s+((?:[^\s,;:.]+\s*){1,6})/i.exec(after)?.[1];
  // "35% of pupils walked" is about pupils. "Its", "what it was" and a word of the scale's own are about what is drawn.
  if (of)
    return !/^(?:its|their|his|her|my|our|your|what|that|last|one|the (?:old|new|first|last|other|usual|original|normal)\b)/i.test(of) &&
      !of.split(/\s+/).some(known)
      ? []
      : !to && [...before.matchAll(SHORT)].length
        ? ["less"]
        : ["of"];
  if (/^\s+as\s+(?!the\b|it\b|they\b|we\b|a\b)[a-z]+\s+as\b/i.test(after)) return ["of"];
  if (LOWER.test(after)) return ["less"];
  if (HIGHER.test(after)) return ["more"];
  if (COMPARES.test(after)) return ["less", "more"];
  if (!LOOSE.test(after)) return [];
  if (to) return ["of", "less", "more"];
  const way = wayBefore(before);
  return way > 0 ? ["more"] : way < 0 ? ["less"] : new RegExp(`\\bby\\s+${NEARLY}$`, "i").test(before) ? ["less", "more"] : ["less", "more", "of"];
}
const LY: Record<string, string> = { hour: "hourly", day: "daily", night: "nightly", week: "weekly", month: "monthly", year: "yearly|annual" };
/** What follows a figure and only says again what the scale says: "a month" where the scale is a cost a month, "points" where it counts in points. */
function again(after: string, name: string, unit: string): { long: number; word: string } {
  const m = /^\s+(?:(points?|marks?)\b)?/i.exec(after),
    word = !unit && m?.[1] && new RegExp(`\\b${m[1].replace(/s$/i, "")}s?\\b`, "i").test(name) ? ` ${m[1]}` : "",
    rest = after.slice(word.length),
    rate = /^\s+(?:an?|per|each|every)\s+([a-z]+)\b/i.exec(rest),
    w = rate?.[1]?.toLowerCase();
  return {
    word,
    long:
      word.length +
      (w && new RegExp(`\\b(?:an?|per|each|every)\\s+${w}\\b${LY[w] ? `|\\b(?:${LY[w]})\\b` : ""}`, "i").test(name) ? rate![0].length : 0),
  };
}
/** The figures in a title that are so much of the scale's own unit and are told as a change: "9 s slower", "cut £30 from", "rose 12 points", and "saved £30 a month" where the scale is a cost a month. */
function changes(title: string, unit: string, name = ""): Figure[] {
  const n = "(?<![\\d.,\u00a3$\u20ac])(\\d[\\d,]*(?:\\.\\d+)?)",
    money = /^[\u00a3$\u20ac]$/.test(unit),
    u = unit === "%" ? SPOKEN.points : (SPOKEN[unit] ?? unit.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"));
  const re = new RegExp(
    money
      ? `(?<![\\d.,])${unit === "$" ? "\\$" : unit}(\\d[\\d,]*(?:\\.\\d+)?)(?![\\d]|[.,]\\d|\\s?(?:k|m|bn|million|billion)\\b)`
      : u
        ? `${n}[\\s\u00a0-]?(?:${u})(?![\\w\u00b2\u00b3/])`
        : `${n}(?![\\d%]|[.,]\\d|\\s?(?:%|per ?cent|times|-fold))`,
    "gi",
  );
  return [...title.matchAll(re)].flatMap((m) => {
    const v = Number(m[1]!.replace(/,/g, "")),
      at = m.index,
      more = again(title.slice(at + m[0].length), name, unit),
      end = at + m[0].length + more.long,
      after = title.slice(end),
      before = title.slice(0, at),
      dp = (m[1]!.split(".")[1] ?? "").length;
    const told = LOWER.test(after) || HIGHER.test(after) || COMPARES.test(after),
      by = new RegExp(`\\bby\\s+${NEARLY}$`, "i").test(before),
      did =
        !!(unit || more.word) &&
        new RegExp(`(?:${[UP, DOWN, SHORT, ...MADE.map(([q]) => q), ADDS].map((q) => q.source).join("|")})\\s+(?:of\\s+)?${NEARLY}$`, "i").test(
          before,
        );
    return v > 0 && (told || ((by || did) && (LOOSE.test(after) || /^\s+of\b/i.test(after))))
      ? [{ at, end, said: m[0] + more.word, v, near: 0.51 * 10 ** -dp }]
      : [];
  });
}
/**
 * The title's own numbers that are printed nowhere on the picture and come from two that are: "lost 21%" where the first and the last of a line are 80 and 63.2.
 * Each says which pair it is, which of the two it is told of, and the words for it. Nothing where the title gives both numbers itself, where two different pairs
 * would fit, where nothing on the scale is no amount of it, or where the scale is itself in hundredths and "12%" could be points.
 */
export function worked(
  title: string,
  pairs: readonly Both[],
  o: {
    /** What the scale is called, and counts in. */ name: string;
    unit?: string;
    /** What the rows, lines and columns are called. */ names?: readonly string[];
    /** Words the picture prints already. */ said?: readonly string[];
  },
): Worked[] {
  const unit = (o.unit ?? "").trim(),
    out: Worked[] = [];
  if (!pairs.length || !/\d/.test(title) || noZero(o.name, unit)) return out;
  const own = [o.name, ...(o.names ?? [])].flatMap(wordsOf).filter((w) => !w.small && w.n === undefined),
    known = (w: string) => wordsOf(w).some((q) => !q.small && q.n === undefined && own.some((k) => sameWord(k, q) >= 0.85));
  const cent = unit === "%" || /%|\bper ?cent|\bpercentage\b/i.test(o.name),
    printed = (f: Figure, tail: string) =>
      (o.said ?? []).some((t) =>
        new RegExp(`(?<![\\d.,])${f.said.match(/\d[\d.,]*\d|\d/)![0].replace(/\./g, "\\.")}(?![\\d]|[.,]\\d)${tail}`, "i").test(t),
      );
  const try1 = (
    f: Figure,
    all: readonly Way[],
    fit: (way: Way, from: number, to: number) => boolean,
    words: (way: Way, against: string) => string,
  ) => {
    const fits = pairs.flatMap((p, pair) =>
      (p.either ? (["b", "a"] as const) : (["b"] as const)).flatMap((at) =>
        all.flatMap((way, k) => {
          const [from, to] = at === "b" ? [p.a, p.b] : [p.b, p.a];
          return p.a !== p.b && p.ta && p.tb && p.ta !== p.tb && fit(way, from, to) ? [{ pair, at, way, k }] : [];
        }),
      ),
    );
    if (new Set(fits.map((q) => [pairs[q.pair]!.ta, pairs[q.pair]!.tb].sort().join("|"))).size !== 1) return;
    const best = fits
        .filter((q) => !pairs[q.pair]!.aside)
        .sort(
          (p, q) =>
            Number(pairs[q.pair]!.hot === q.at) - Number(pairs[p.pair]!.hot === p.at) || Number(q.at === "b") - Number(p.at === "b") || p.k - q.k,
        )[0],
      p = best && pairs[best.pair]!;
    if (!p || out.some((q) => q.pair === best.pair) || (saysNumber(title, p.a, p.ta) && saysNumber(title, p.b, p.tb))) return;
    out.push({
      pair: best.pair,
      at: best.at,
      text: words(best.way, best.at === "b" ? p.ta : p.tb) + (p.which && best.way !== "of" ? ` than ${best.at === "b" ? p.ta : p.tb}` : ""),
    });
  };
  const than = (f: Figure) => (way: Way, against: string) =>
    way === "of" ? `${f.said} of ${against}` : `${f.said} ${way === "less" && /^\s+fewer\b/i.test(title.slice(f.end)) ? "fewer" : way}`;
  if (!cent)
    for (const f of hundredths(title))
      if (!printed(f, "\\s?(?:%|per ?cent)"))
        try1(
          f,
          ways(title, f, known),
          (way, from, to) =>
            from > 0 && to > 0 && Math.abs(to / from - (way === "of" ? f.v / 100 : way === "more" ? 1 + f.v / 100 : 1 - f.v / 100)) <= f.near,
          than(f),
        );
  if (!cent)
    for (const m of title.matchAll(
      /(?<![\d.,])(\d+(?:\.\d+)?) times(?=\s+(?:as|the|that|what|its|their|his|her|more|higher|larger|bigger|greater|[a-z]+er)\b)/gi,
    )) {
      const v = Number(m[1]),
        f: Figure = { at: m.index, end: m.index + m[0].length, said: m[0], v, near: m[1]!.includes(".") ? 0.06 : 0.16 * v };
      if (v > 1 && !printed(f, " times"))
        try1(
          f,
          ["of"],
          (_, from, to) => from > 0 && Math.abs(to / from - v) <= f.near,
          (_, against) => `${f.said} ${against}`,
        );
    }
  for (const f of changes(title, unit, o.name))
    if (!printed(f, "")) {
      const all = ways(title, f, known).filter((w) => w !== "of");
      try1(f, all, (way, from, to) => Math.abs((way === "more" ? to - from : from - to) - f.v) <= f.near, than(f));
    }
  return out;
}

/* ---------------- steps that are times, with one missing ---------------- */

type Span = { a: number; b: number; from: string; to: string };
/** `next`: how much later than the end of one step the next one starts when nothing is missing: a year or a week, nothing where they share it, or three days over a weekend. */
type Spans = {
  l: Span[];
  next: number;
  ages?: boolean;
  /** After step `i` comes a holiday, and nothing is missing there. */ off?: (i: number) => boolean;
};
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"],
  NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  DASH = "\\s?(?:-|\\u2013|\\u2014|to)\\s?";
/**
 * What each step along the bottom covers, where every one is a stretch of whole years, months, days, weeks or ages, so that where one ends and the next
 * begins is certain. Distances and money run on between their numbers, and those are left alone.
 */
function spans(steps: readonly string[], axis: string): Spans | null {
  if (steps.length < 2) return null;
  const t = steps.map((s) => s.trim().replace(/\s+/g, " ")),
    read = (one: (s: string, i: number) => Span | null): Span[] | null => {
      const l = t.map(one);
      return l.every((x): x is Span => !!x) ? l : null;
    };
  // What the numbers count, from the steps' own words or the name of the axis: "Weeks 1–4", "Age band", "Time, weeks". A distance run in a week is no week.
  const last = t.length - 1,
    WHOLE = "(weeks?|days?|months?|terms?|lessons?|sessions?|ages?|aged)",
    counted = (new RegExp(`\\b${WHOLE}\\b`, "i").exec(t.join(" ")) ??
      new RegExp(`^${WHOLE}\\b`, "i").exec(axis.trim()) ??
      new RegExp(`[\\s,(]${WHOLE}\\)?$`, "i").exec(axis.trim()))?.[1]
      ?.toLowerCase()
      .replace(/^(?:aged|ages)$/, "age")
      .replace(/s$/, "");
  const met = (l: Span[]) => (l.some((s, i) => i > 0 && s.a === l[i - 1]!.b) ? 0 : 1),
    rising = (l: Span[]) => l.every((s, i) => s.b >= s.a && (!i || s.a > l[i - 1]!.a));
  // "2019/20" is one school or tax year.
  const school = read((s) => {
    const m = /^(?:FY ?)?(\d{4})\/(\d{2}|\d{4})$/i.exec(s);
    return m && Number(m[2]!.slice(-2)) === (Number(m[1]) + 1) % 100 ? { a: Number(m[1]), b: Number(m[1]), from: s, to: s } : null;
  });
  if (school) return rising(school) ? { l: school, next: 1 } : null;
  const year = (s: string) => Number(s) >= 1000 && Number(s) <= 2100,
    whole = (a: number, b: number, from = String(a), to = String(b)): Span => ({ a, b, from, to });
  const years = read((s, i) => {
    const m = new RegExp(`^(\\d{4})${DASH}(\\d{4}|\\d{2})$`, "i").exec(s),
      open =
        i === last
          ? (/^(?:from |since )?(\d{4})(?: ?(?:\+|on|onwards?|and (?:after|later)))$/i.exec(s) ?? /^(?:from|since) (\d{4})$/i.exec(s))
          : null,
      early = !i ? /^(?:before|up to|until) (\d{4})$/i.exec(s) : null;
    if (open && year(open[1]!)) return whole(Number(open[1]), 9999);
    if (early && year(early[1]!)) return whole(0, Number(early[1]) - (/^before/i.test(s) ? 1 : 0));
    if (!m || !year(m[1]!)) return null;
    const a = Number(m[1]),
      b = m[2]!.length === 2 ? Number(`${m[1]!.slice(0, 2)}${m[2]}`) : Number(m[2]);
    return year(String(b)) && b > a ? whole(a, b) : null;
  });
  if (years) return rising(years) ? { l: years, next: met(years) } : null;
  // "1970s, 1980s" and "Q1, Q2", "Q3 2022", "2022 Q3".
  const tens = read((s) => {
    const m = /^(?:the )?(\d{3}0)s$/i.exec(s);
    return m && year(m[1]!) ? whole(Number(m[1]), Number(m[1]) + 9, `the ${m[1]}s`, `the ${m[1]}s`) : null;
  });
  if (tens) return rising(tens) ? { l: tens, next: 1 } : null;
  const fours = read((s) => {
    const m = /^Q([1-4])(?:,? (\d{4}))?$/i.exec(s) ?? /^(\d{4}),? Q([1-4])$/i.exec(s);
    if (!m) return null;
    const [q, y] = /^Q/i.test(s) ? [Number(m[1]), m[2] ? Number(m[2]) : 0] : [Number(m[2]), Number(m[1])];
    return whole(y * 4 + q, y * 4 + q, s, s);
  });
  if (fours) {
    const bare = t.every((s) => /^Q\d$/i.test(s));
    if (bare)
      for (const [i, s] of fours.entries())
        while (i && s.a <= fours[i - 1]!.a) {
          s.a += 4;
          s.b += 4;
        }
    if (!bare && !t.every((s) => /\d{4}/.test(s))) return null;
    const first = fours[0]!.a - 1;
    for (const s of fours) {
      s.a -= first;
      s.b -= first;
    }
    return rising(fours) && (!bare || fours.at(-1)!.b <= 4) ? { l: fours, next: 1 } : null;
  }
  // "Jan–Mar", "Oct–Dec 2023", "1–7 May", "28 Apr–4 May 2024", "May 1–7": whole months or whole days, where one end may leave to the other what they share.
  const month = (t: string) => MONTHS.indexOf(t.slice(0, 3).toLowerCase()),
    name =
      "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?",
    nth = "(\\d{1,2})(?:st|nd|rd|th)?";
  const end = (t: string) => {
    const m = new RegExp(`^(?:${nth}(?: ${name})?|${name}(?: ${nth})?)(?:,? (\\d{4}))?$`, "i").exec(t.trim()),
      d = m?.[1] ?? m?.[4],
      n = m?.[2] ?? m?.[3];
    return m ? { d: d ? Number(d) : null, m: n ? month(n) : null, y: m[5] ? Number(m[5]) : null } : null;
  };
  const both = t.map((s) => {
      const m = new RegExp(`^(.+?)${DASH}(.+)$`, "i").exec(s),
        a = m && end(m[1]!),
        b = m && end(m[2]!);
      if (!a || !b || (a.d === null) !== (b.d === null) || (a.d === null && (a.m === null || b.m === null))) return null;
      const m1 = a.m ?? b.m,
        m2 = b.m ?? a.m;
      return m1 === null || m2 === null
        ? null
        : { d1: a.d, d2: b.d, m1, m2, y1: a.y ?? (b.y === null ? null : m1 > m2 ? b.y - 1 : b.y), y2: b.y ?? a.y };
    }),
    dated = both.every((x): x is NonNullable<typeof x> => !!x) ? both : null;
  if (dated && dated.every((x) => (x.d1 === null) === (dated[0]!.d1 === null) && (x.y1 === null) === (dated[0]!.y1 === null))) {
    // Without a year, a February of 29 days is one of a leap year, and a step that would go back is in the next year.
    const days = dated[0]!.d1 !== null,
      bare = dated[0]!.y1 === null,
      any = dated.some((x) => (x.m1 === 1 && x.d1 === 29) || (x.m2 === 1 && x.d2 === 29)) ? 2004 : 2001,
      at = (y: number | null, m: number, d: number | null) => (days ? Date.UTC(y ?? any, m, d!) / 864e5 : (y ?? any) * 12 + m),
      said = (y: number | null, m: number, d: number | null) => `${days ? `${d} ` : ""}${NAMES[m]}${!days && y !== null ? ` ${y}` : ""}`,
      turn = days ? 365 : 12;
    const l = dated.map(
      (x): Span => ({ a: at(x.y1, x.m1, x.d1), b: at(x.y2, x.m2, x.d2), from: said(x.y1, x.m1, x.d1), to: said(x.y2, x.m2, x.d2) }),
    );
    if (bare)
      for (const [i, s] of l.entries()) {
        while (i && s.a <= l[i - 1]!.a) {
          s.a += turn;
          s.b += turn;
        }
        if (s.b < s.a) s.b += turn;
      }
    const first = l[0]!.a - 1;
    for (const s of l) {
      s.a -= first;
      s.b -= first;
    }
    // A school or a working week leaves out its weekend every time, and nothing is missing there.
    const least = Math.min(...l.slice(1).map((s, i) => s.a - l[i]!.b)); // School is shut in August, and for a week or two between half terms.
    const long = l.map((s) => s.b - s.a + 1),
      off = (i: number) => {
        const [x, y] = [dated[i]!, dated[i + 1]!],
          gap = l[i + 1]!.a - l[i]!.b - 1;
        return (
          (y.m1 === 8 && (x.m2 === 6 || (x.m2 === 5 && days)) && gap <= (days ? 75 : 1)) ||
          (days && gap <= 17 && [long[i]!, long[i + 1]!].every((n) => n >= 26 && n <= 64))
        );
      };
    return rising(l) && (!bare || l.at(-1)!.b - l[0]!.a < turn) ? { l, next: days && least > 1 && least <= 3 ? least : 1, off } : null;
  }
  // "Weeks 1–4", "18–24" under "Age". A number of anything that isn't counted in whole ones could go on between them.
  if (!counted) return null;
  const label = counted === "age" ? "" : `${counted} `,
    nums = read((s, i) => {
      const m = new RegExp(`^(?:[a-z]+ )?(\\d{1,3})${DASH}(\\d{1,3})(?: ?[a-z]+)?$`, "i").exec(s),
        open = i === last ? /^(?:[a-z]+ )?(\d{1,3})(?: ?\+|(?: [a-z]+)? (?:and|or) (?:over|older|above|more|later|after))$/i.exec(s) : null,
        early = !i ? /^(?:under|below) (\d{1,3})$/i.exec(s) : null;
      return open
        ? whole(Number(open[1]), 9999, `${label}${open[1]}`)
        : early
          ? whole(0, Number(early[1]) - 1, "", `${label}${Number(early[1]) - 1}`)
          : m && Number(m[2]) > Number(m[1])
            ? whole(Number(m[1]), Number(m[2]), `${label}${Number(m[1])}`, `${label}${Number(m[2])}`)
            : null;
    });
  return nums && rising(nums) ? { l: nums, next: met(nums), ages: counted === "age" } : null;
}
/**
 * The places along the bottom where one step ends and the next starts later than it should: between 1643 and 1660, between week 8 and week 13.
 * Steps that are apart because someone chose them so leave no gap: one is told only where most of the steps join, or one does and one doesn't, and never for ages.
 * `at` is the middle of each step's own time, where every one has an end, so that a missing one can take the room it would have had.
 */
export function holes(steps: readonly string[], axis: string): { list: { after: number; from: string; to: string }[]; at: number[] | null } {
  const t = spans(steps, axis),
    apart =
      t && !t.ages
        ? t.l.flatMap((s, i) => {
            const n = t.l[i + 1];
            return n && n.a > s.b + Math.max(1, t.next) && !t.off?.(i) ? [{ after: i, from: s.to, to: n.from }] : [];
          })
        : [],
    joined = steps.length - 1 - apart.length,
    list = joined > apart.length || (joined === 1 && apart.length === 1) ? apart : [];
  return { list, at: t && t.l.every((s) => s.a > 0 && s.b < 9999) ? t.l.map((s) => (s.a + s.b) / 2) : null };
}
