import { about, wordsOf } from "./likeness";
import { book, dayNumber, isGap, isUnit, MONTH, monthOf, normaliseUnit, plainName, squash, unitFactor } from "./num";
import type { Copied } from "./plan";
import { has, type Col, type Table } from "./table";
import type { Sentence } from "./text";
import { hourOf } from "./hour";
import { lengths, timeIn } from "./times";
import { wordNumber } from "./written";

/**
 * A share whose line is drawn by a number or a clock: "107 of 166 visits came before midnight", "31 of 80 trains were more
 * than 5 minutes late". The file holds the time or the number itself and no column that says yes or no.
 *
 * The line comes from the words alone: the name of the part, the measure, the title, the limit, or the sentence that gives
 * the count. Each one found becomes a yes-or-no column made for the search, beside the person's own, and the search in
 * behind.ts asks of it what it asks of any other: does it give back every part and every whole? Which side counts, and
 * whether a reading on the line itself is in, are tried as well, and paid for as tries. A value nobody named is never tried.
 */

/** A line the words draw along a scale. */
export type Line = {
  v: number;
  as: "clock" | "number" | "date" | "year";
  /** "min", "day", "mph", "£", or a noun of the write-up's own, "marks". */
  unit?: string;
  noun?: string;
  /** For a day and a month with no year: the year is the file's. */
  day?: { d: number; m: number; y?: number };
  /** Which side counts, where the words say, and whether they put the line itself on it. */
  side?: "under" | "over";
  on?: boolean;
  /** What the line is called on a picture, "5 minutes late", and what counts, "more than 5 minutes late". */
  name: string;
  say: string;
  /** How plainly it is said, 0 to 1. */
  said: number;
  /** The words round it, which may name the column. */
  near: string;
};
/** The line a made column was cut at, and the numbers it was cut from. */
export type Cut = {
  /** The person's own column. */
  of: string;
  as: "clock" | "number" | "date";
  op: "<" | "<=" | ">" | ">=";
  v: number;
  unit?: string;
  name: string;
  say: string;
  /** The numbers settle whether a reading on the line itself counts. Said where they settle it otherwise than the words do. */
  exact?: "in" | "out";
  /** Every row's place on the scale. Times of day run on past 24 where a night passes midnight. */
  num: Float64Array;
  /** The value as the words give it, in their own unit, and what the column's numbers are multiplied by to be in it: a file in minutes, "within 24 hours". */
  told: number;
  to?: { by: number; unit: string };
  /** Its share of all that could have been counted, and what the words are worth beside the numbers, in powers of ten. */
  w: number;
  plain: number;
};

/* ---------------- the words ---------------- */

const TENS = "twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety",
  UNITS1 = "one|two|three|four|five|six|seven|eight|nine",
  WORDED = new RegExp(
    `\\b(?:a hundred|(?:${TENS})(?:[- ](?:${UNITS1}))?|zero|${UNITS1}|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)\\b`,
    "gi",
  );
/** Numbers in words as figures, and "an hour" as one. */
const figured = (s: string) =>
  squash(
    s
      .replace(/[\u2013\u2014]/g, "-")
      .replace(/\b(within|under|over|than|first|about) an? (second|minute|hour|day|week|month|year)\b/gi, "$1 1 $2")
      .replace(WORDED, (w) => String(wordNumber(w) ?? w)),
  );

const TIME = "(?:midnight|noon|mid-?day|\\d{1,2}[:.][0-5]\\d(?:\\s?[ap]\\.?m\\b\\.?)?|\\d{1,2}\\s?(?:[ap]\\.?m\\b\\.?|o'?clock))",
  NUM = "([£$€]?)(-?\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|-?\\d+(?:\\.\\d+)?)(?![\\d]|[.,:]\\d)",
  DAY = `(?:(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+(${MONTH})|(${MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?)(?!\\w)(?:,?\\s+(\\d{4}))?`;
/** What a number is counted along: "day 7", "week 3". */
const STEP =
  "(seconds?|minutes?|hours?|days?|weeks?|months?|years?|sessions?|trials?|rounds?|laps?|miles?|attempts?|visits?|ages?|years? group|yr|pages?|chapters?)";
/** A unit of time or a word for one, as units are written here. */
const TIMED = book<string>({
  ms: "ms",
  s: "s",
  sec: "s",
  secs: "s",
  second: "s",
  seconds: "s",
  min: "min",
  mins: "min",
  minute: "min",
  minutes: "min",
  h: "h",
  hr: "h",
  hrs: "h",
  hour: "h",
  hours: "h",
  day: "day",
  days: "day",
  week: "week",
  weeks: "week",
  wk: "week",
  wks: "week",
  month: "month",
  months: "month",
  year: "year",
  years: "year",
  yr: "year",
  yrs: "year",
});
const PER_SECOND = book<number>({ ms: 0.001, s: 1, min: 60, h: 3600, day: 86400, week: 604800 });
const factor = (from: string, to: string): number | null =>
  from === to ? 1 : PER_SECOND[from] && PER_SECOND[to] ? PER_SECOND[from]! / PER_SECOND[to]! : unitFactor(from, to);
const WORDY = book<string>({
  "per cent": "%",
  percent: "%",
  degrees: "°C",
  pounds: "£",
  metres: "m",
  metre: "m",
  centimetres: "cm",
  millimetres: "mm",
  kilometres: "km",
  km: "km",
  grams: "g",
  kilograms: "kg",
  kilos: "kg",
  decibels: "dB",
  litres: "l",
  millilitres: "ml",
  lux: "lux",
  newtons: "N",
  volts: "V",
  watts: "W",
});
const unitOf = (w: string): string | undefined => {
  const l = w.toLowerCase();
  return (
    TIMED[l] ??
    WORDY[l] ??
    (/^(?:[a-z]|[A-Z]{1,2})$/.test(w) && !/^(?:m|g|s|h|N|K|V|A|W|J)$/.test(w) ? undefined : isUnit(w) ? normaliseUnit(w) : undefined)
  );
};

type Hit = Pick<Line, "v" | "as" | "unit" | "noun" | "day" | "side" | "on" | "name" | "say">;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Words that say how a length or a number of days is meant, kept with it: "5 minutes late". */
const MEANT = /^(?:late|early|behind|ahead|overdue|old|long|wide|tall|high|deep|away|apart|off)\b/i,
  PLAIN = /^[a-z][a-z-]{2,14}$/i,
  STOP =
    /^(?:and|or|but|than|of|in|on|at|by|for|with|without|before|after|the|a|an|to|from|was|were|is|are|had|has|have|came|got|did|not|when|while|which|that|who|as|if|so|out|per|each|every|against|compared|people|times?|more|less|over|under|above|below|within|between|this|these|those|their|its|it|i|we|they|he|she)$/i;

/** After a number: its unit or the noun it counts, the words that go with it, and what is left. */
function after(rest: string): { unit?: string; noun?: string; words: string; left: string } {
  let left = rest,
    words = "",
    unit: string | undefined,
    noun: string | undefined;
  const take = (n: number) => {
    words += left.slice(0, n);
    left = left.slice(n);
  };
  const pct = /^\s?(%|per cent\b|°C?|µ?[A-Za-z]+\/[A-Za-z]+[23]?)/.exec(left),
    w = pct ?? /^[\s-]?([A-Za-z]+)\b/.exec(left);
  if (w) {
    const u = unitOf(w[1]!);
    if (u) {
      unit = u;
      take(w[0].length);
    } else if (/^\s/.test(w[0]) && PLAIN.test(w[1]!) && !STOP.test(w[1]!) && !MEANT.test(w[1]!)) {
      noun = w[1]!;
    }
  }
  const m = /^\s([a-z]+)/i.exec(left);
  if (unit && m && MEANT.test(m[1]!)) take(m[0].length);
  return { ...(unit ? { unit } : {}), ...(noun ? { noun } : {}), words, left };
}
const OVER =
    "(?:more|greater|higher|longer|later|older|bigger|larger|heavier|farther|further|taller|warmer|hotter|louder|wider|deeper) than|over|above|past|beyond|exceed(?:ed|s|ing)?|in excess of|after|>",
  OVER_ON = "at least|no less than|not less than|no fewer than|a minimum of|reach(?:ed|es|ing)?|scor(?:ed|ing) at least|\u2265|>=",
  UNDER =
    "(?:less|fewer|lower|shorter|younger|sooner|earlier|smaller|lighter|cheaper|cooler|colder|narrower|nearer|closer) than|under|below|before|inside|<",
  UNDER_ON =
    "within(?: the first)?|(?:in|during) the first|up to|at most|no more than|not more than|no longer than|no later than|a maximum of|until|\u2264|<=",
  EITHER = "(?:faster|quicker|slower|better|worse) than";
const MORE =
    "(?:or|and) (?:more|over|above|older|later|longer|higher|greater|up|upwards|better|heavier|taller|after|warmer|hotter|faster|beyond|further|farther|louder|wider|deeper|away)|plus|upwards|onwards|\\+",
  LESS = "(?:or|and) (?:less|under|below|fewer|younger|earlier|shorter|lower|sooner|before|lighter|smaller|cooler|colder|slower)",
  LIMIT = "(?:speed |time |age |legal |weight |safe )?(?:limit|pass ?mark|target|aim|threshold|cut-?off|standard|goal|guideline)";
const start = "(?<![\\w-])",
  MONTHS = new RegExp(`^(?:${MONTH})$`, "i"),
  CLOCKED = /^\s?[ap]\.?m\b/i;
/** Every line one piece of writing draws. */
export function linesIn(text: string): Hit[] {
  const t = figured(text),
    out: Hit[] = [],
    add = (h: Hit) => {
      if (!out.some((o) => o.as === h.as && o.v === h.v && o.unit === h.unit && o.side === h.side)) out.push(h);
    };
  /* A time of day. */
  for (const m of t.matchAll(
    new RegExp(
      `(?:${start}(before|by|until|till|up to|earlier than|prior to|after|since|from|past|later than|beyond)\\s+(?:about\\s+)?)?(?<![\\w:.£$€])(${TIME})(?:\\s+(onwards|or later|or after|or earlier|or before))?`,
      "gi",
    ),
  )) {
    const v = hourOf(
      m[2]!
        .replace(/mid-?day/i, "noon")
        .replace(/(\d)\.(\d\d)/, "$1:$2")
        .replace(/\s?o'?clock/i, ":00"),
    );
    if (v === null) continue;
    const way = (m[1] ?? "").toLowerCase(),
      tail = (m[3] ?? "").toLowerCase();
    if (
      !way &&
      !tail &&
      !/midnight|noon|day/i.test(m[2]!) &&
      !/\b(?:split|cut|cut-?off|divided?|deadline|either side of|line)\b[^.;\d]{0,20}$/i.test(t.slice(0, m.index))
    )
      continue;
    const side =
      /^(?:before|by|until|till|up to|earlier|prior)/.test(way) || /earlier|before/.test(tail)
        ? ("under" as const)
        : way || tail
          ? ("over" as const)
          : undefined;
    if (/^(?:from|past)$/.test(way) && !tail && !/[ap]\.?m|midnight|noon|:/i.test(m[2]!)) continue;
    add({
      v,
      as: "clock",
      ...(side ? { side, on: !!tail || /^(?:by|until|till|up to|since|from)$/.test(way) } : {}),
      name: cap(m[2]!.trim()),
      say: squash(`${way || (side ? "at" : "")} ${m[2]} ${tail}`),
    });
  }
  /* A day and a month. */
  for (const m of t.matchAll(
    new RegExp(
      `${start}(before|by|until|till|up to|no later than|earlier than|on or before|after|since|from|later than|on or after)\\s+(?:the\\s+)?${DAY}(?:\\s+(onwards|or later))?`,
      "gi",
    ),
  )) {
    const way = m[1]!.toLowerCase(),
      d = Number(m[2] ?? m[5]),
      mo = monthOf((m[3] ?? m[4])!),
      side = /^(?:before|by|until|till|up to|no later|earlier|on or before)/.test(way) ? ("under" as const) : ("over" as const),
      name = `${d} ${cap((m[3] ?? m[4])!.toLowerCase())}`;
    if (d < 1 || d > 31) continue;
    add({
      v: mo * 100 + d,
      as: "date",
      day: { d, m: mo, ...(m[6] ? { y: Number(m[6]) } : {}) },
      side,
      on: !/^(?:before|after|earlier than|later than)$/.test(way) || !!m[7],
      name,
      say: `${way} ${name}`,
    });
  }
  /* A year, on a column of years. */
  for (const m of t.matchAll(
    new RegExp(
      `${start}(before|by|until|up to|after|since|from)\\s+((?:1[5-9]|20)\\d\\d)(?![\\d.,:/-]|\\s?(?:%|[a-z]*metres|people|steps))(?:\\s+(onwards|or later))?`,
      "gi",
    ),
  )) {
    const way = m[1]!.toLowerCase(),
      side = /^(?:before|by|until|up to)$/.test(way) ? ("under" as const) : ("over" as const);
    add({ v: Number(m[2]), as: "year", side, on: !/^(?:before|after)$/.test(way), name: m[2]!, say: `${way} ${m[2]}` });
  }
  /* "by day 7", "after week 3". */
  for (const m of t.matchAll(
    new RegExp(
      `${start}(before|by|by the end of|until|up to|within|after|since|from|past|beyond|under|over|above|below)\\s+(?:the\\s+)?${STEP}\\s+(\\d{1,4})(?![\\d.,:%]\\d|\\s?(?:to|-)\\s?\\d)(?:\\s+(onwards|or later))?`,
      "gi",
    ),
  )) {
    const way = m[1]!.toLowerCase(),
      side = /^(?:before|by|until|up to|within|under|below)/.test(way) ? ("under" as const) : ("over" as const),
      word = m[2]!.toLowerCase();
    add({
      v: Number(m[3]),
      as: "number",
      unit: TIMED[word],
      noun: word.replace(/s$/, ""),
      side,
      on: !/^(?:before|after|past|beyond|under|over|above|below)$/.test(way),
      name: `${cap(word.replace(/s$/, ""))} ${m[3]}`,
      say: `${way} ${word} ${m[3]}`,
    });
  }
  /* A number, with the words before it. */
  for (const [words, side, on] of [
    [OVER, "over", false],
    [OVER_ON, "over", true],
    [UNDER, "under", false],
    [UNDER_ON, "under", true],
    [EITHER, undefined, false],
  ] as const)
    for (const m of t.matchAll(
      new RegExp(
        `(?:${/^[a-z(]/.test(words) ? start : ""}(?<!\\b(?:no|not) )(${words}))(?:-(?=\\d)|\\s*)(?:(?:the|a|an|our|my)\\s+)?(?:${LIMIT}\\s+(?:of\\s+)?)?(?:age(?:d)?\\s+)?${NUM}`,
        "gi",
      ),
    )) {
      const way = m[1]!.toLowerCase(),
        v = Number(m[3]!.replace(/,/g, "")),
        q = after(t.slice(m.index + m[0].length)),
        unit = m[2] || q.unit;
      if (
        /^\s?(?:to|-)\s?\d/.test(q.left) ||
        /^(?:st|nd|rd|th)\b/.test(q.left) ||
        MONTHS.test(q.noun ?? "") ||
        CLOCKED.test(t.slice(m.index + m[0].length)) ||
        (way === "over" && /^over the\s+\d/i.test(m[0]) && !!PER_SECOND[unit ?? ""]) ||
        /\bbetween\b[^.;]{0,24}$/i.test(t.slice(0, m.index))
      )
        continue;
      // "After 10" and "before 6" are times or steps nobody can place without their unit.
      if (/^(?:after|before|past|until|reach)/.test(way) && !unit && !q.noun) continue;
      const bare = `${m[2]}${m[3]}${q.words}`;
      add({
        v,
        as: "number",
        ...(unit ? { unit } : {}),
        ...(q.noun ? { noun: q.noun } : {}),
        ...(side ? { side, on } : {}),
        name: bare,
        say: `${way} ${bare}`,
      });
    }
  /* A number, with the words after it. */
  for (const m of t.matchAll(new RegExp(`(?<![\\w.,:£$€/-])${NUM}`, "g"))) {
    const v = Number(m[2]!.replace(/,/g, "")),
      q = after(t.slice(m.index + m[0].length)),
      unit = m[1] || q.unit,
      bare = `${m[1]}${m[2]}${q.words}`,
      noun = q.noun ? new RegExp(`^\\s${q.noun}`) : null,
      rest = noun ? q.left.replace(noun, "") : q.left,
      tail =
        new RegExp(`^\\s?(?:(${MORE})|(${LESS}))(?![a-z])`, "i").exec(rest) ?? new RegExp(`^\\s?(?:(${MORE})|(${LESS}))(?![a-z])`, "i").exec(q.left),
      at = new RegExp(`^\\s?${LIMIT}\\b`, "i").exec(q.left);
    if (tail)
      add({
        v,
        as: "number",
        ...(unit ? { unit } : {}),
        ...(q.noun ? { noun: q.noun } : {}),
        side: tail[1] ? "over" : "under",
        on: true,
        name: bare,
        say: tail[1] === "+" ? `${bare} or more` : `${bare} ${(tail[1] ?? tail[2])!.toLowerCase()}`,
      });
    else if (at || new RegExp(`\\b${LIMIT}\\b(?:\\s+(?:of|is|was|at|for[a-z ]{0,20}))?:?\\s*$`, "i").test(t.slice(0, m.index)))
      add({ v, as: "number", ...(unit ? { unit } : {}), name: bare, say: `past ${bare}` });
  }
  return out;
}

const PAST =
    /\b(?:over|above|past|beyond|exceed\w*|broke|breaking|breach\w*|speeding|too (?:fast|long|high|late|loud|hot|warm|many|much|old|big|heavy))\b/i,
  SHORT = /\b(?:under|below|within|inside|too (?:slow|short|low|cold|few|young|small|light))\b/i;
/** "I counted a train as late when it was more than 5 minutes behind." */
const MEANS =
  /\b(?:count(?:ed|s|ing)?|class(?:ed|es|ified)?|call(?:ed|s)?|treat(?:ed|s)?|defin(?:e[ds]?|ing|ition)|means?|meant|record(?:ed|s)?|score[ds]?|mark(?:ed|s)?|took|taken|regard(?:ed)?|if|when(?:ever)?)\b/i;
/** The lines the words of an answer and its write-up draw, most plainly said first. */
export function linesSaid(c: Copied, all: Sentence[]): Line[] {
  const shares = c.kind === "shares" && c.across.length === 2,
    part = shares ? c.across[0]!.name : "",
    out: Line[] = [],
    put = (h: Hit, said: number, near: string) => {
      const had = out.find((o) => o.as === h.as && o.v === h.v && (o.unit ?? h.unit) === (h.unit ?? o.unit));
      if (!had) {
        out.push({ ...h, said, near });
        return;
      }
      // The same line said again bears it out; the plainest saying gives its name and side.
      had.unit ??= h.unit;
      had.noun ??= h.noun;
      had.near += ` ; ${near}`;
      if (!had.side && h.side) {
        had.side = h.side;
        had.on = h.on;
        had.say = h.say;
      }
    };
  const from = (text: string | undefined, said: number, near = "") => {
      if (text) for (const h of linesIn(text)) put(h, said, `${text} ; ${near}`);
    },
    own = `${part} ; ${c.measure} ; ${c.title}`;
  from(part, 1, c.measure);
  from([c.measure, c.unit === "%" ? "" : c.unit, c.tail].filter(Boolean).join(", "), 0.95);
  from(c.title, 0.85, own);
  if (c.limit && Number.isFinite(c.limit.v)) {
    const text = figured(c.limit.text),
      n = new RegExp(NUM).exec(text),
      q = n ? after(text.slice(n.index + n[0].length)) : null,
      unit = n?.[1] || q?.unit,
      side = PAST.test(own) && !SHORT.test(own) ? ("over" as const) : SHORT.test(own) && !PAST.test(own) ? ("under" as const) : undefined,
      clock = hourOf(c.limit.text),
      bare = n ? `${n[1]}${n[2]}${q!.words}` : c.limit.text;
    if (clock !== null)
      put(
        { v: clock, as: "clock", ...(side ? { side, on: false } : {}), name: cap(c.limit.text), say: c.limit.text },
        0.85,
        `${c.limit.name} ; ${own}`,
      );
    else
      put(
        {
          v: c.limit.v,
          as: "number",
          ...(unit ? { unit } : {}),
          ...(q?.noun ? { noun: q.noun } : {}),
          ...(side ? { side, on: false } : {}),
          name: c.limit.name && !c.limit.name.toLowerCase().includes(bare.toLowerCase()) ? `${cap(c.limit.name)}, ${bare}` : bare,
          say: bare,
        },
        0.85,
        `${c.limit.name} ; ${own}`,
      );
  }
  from(c.note?.text, 0.7, own);
  from(c.tested, 0.6, own);
  // The sentence that gives a count and its whole, or the percentage, and the one that says what the part's name means.
  const nums = (s: string) => new Set([...figured(s).matchAll(/(?<![\d.,])\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, "")))),
    said = wordsOf(part).words.filter((w) => w.length > 3);
  for (const s of all) {
    if (!/\d|midnight|noon|mid-?day/i.test(s.text) && !WORDED.test(s.text)) {
      WORDED.lastIndex = 0;
      continue;
    }
    WORDED.lastIndex = 0;
    const n = nums(s.text),
      gives = c.rows.some((r) => {
        const [a, b] = r.cells;
        return shares ? !!a && !!b && n.has(a.v) && n.has(b.v) : r.cells.some((q) => q && q.text.length > 1 && s.text.includes(q.text));
      });
    if (gives) from(s.text, 0.75, own);
    else if (said.length && said.every((w) => wordsOf(s.text).words.includes(w))) from(s.text, MEANS.test(s.text) ? 0.7 : 0.5, own);
  }
  return out.sort((a, b) => b.said - a.said).slice(0, 8);
}

/* ---------------- the columns a line may stand on ---------------- */

/** Words for one thing: how late a train was is its delay. */
const ALIKE = [
  ["late", "delay", "lateness", "overdue", "delayed", "behind"],
  ["old", "age", "aged", "older", "younger", "ages"],
  ["fast", "speed", "faster", "slower", "speeding", "mph"],
  ["mark", "marks", "score", "scores", "pass", "passed", "grade", "result", "points", "failed"],
  ["tall", "height", "high", "taller"],
  ["heavy", "weight", "mass", "heavier", "lighter"],
  ["long", "length", "duration", "took", "wait", "waited", "longer", "shorter", "time"],
  ["hot", "warm", "cold", "temperature", "temp", "hotter", "colder", "warmer", "cooler"],
  ["loud", "noise", "sound", "louder", "decibels"],
  ["far", "distance", "away", "further"],
  ["reply", "replied", "response", "answered", "respond"],
  ["arrive", "arrived", "arrival", "arrivals"],
  ["up", "germinated", "emerged", "sprouted", "germination", "emergence", "emerge", "germinate"],
].map((l) => new Set(l));
const spoken = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/_/g, " ")
      .match(/[a-z]+/g) ?? [],
  );
/** How far a heading is what the words round a line speak of. */
function fits(near: string, heading: string): number {
  const a = spoken(near),
    b = spoken(heading),
    n = Math.max(...near.split(" ; ").map((p) => about(p, heading)), 0);
  return Math.max(n, ALIKE.some((s) => [...a].some((w) => s.has(w)) && [...b].some((w) => s.has(w))) ? 0.7 : 0);
}

/** Times of day as one stretch: the day begins after the longest time with nothing in it, so 01:00 comes after 23:00. Null for a column of anything else. */
const DAYS = new WeakMap<Col, { num: Float64Array; from: number } | null>();
/** "19.55" or "1955" under a heading that speaks of time, in every cell there is: a time typed without its colon. Of lengths or prices, four in ten would have more than 59 after the dot. */
function dotted(c: Col, full: string[]): boolean {
  if (
    (c.type !== "number" && c.type !== "order") ||
    full.length < 12 ||
    !/\b(?:time|clock|when|at|hour|start|end|began|finish|arriv|depart|left|record|seen|sent)/i.test(plainName(c.name))
  )
    return false;
  const dot = full.filter((r) => /^(?:[01]?\d|2[0-3])\.[0-5]\d$/.test(r.trim())).length;
  return (
    (dot >= full.length * 0.5 && full.every((r) => /^(?:[01]?\d|2[0-3])(?:\.[0-5]\d?)?$/.test(r.trim()))) ||
    full.every((r) => /^(?:[01]\d|2[0-3])[0-5]\d$/.test(r.trim()))
  );
}
const undotted = (r: string): number => {
  const t = r.trim(),
    m = /^(\d\d)(\d\d)$/.exec(t) ?? /^(\d{1,2})(?:\.(\d\d?))?$/.exec(t);
  return m ? Number(m[1]) + Number((m[2] ?? "0").padEnd(2, "0")) / 60 : NaN;
};
function dayOf(c: Col): { num: Float64Array; from: number } | null {
  const had = DAYS.get(c);
  if (had !== undefined) return had;
  let out: { num: Float64Array; from: number } | null = null;
  const full = c.raw.filter((r) => !isGap(r)),
    some = full.slice(0, 40),
    bare = c.type === "number" || c.type === "order";
  if (bare ? dotted(c, full) : some.length > 3 && some.filter((r) => hourOf(r) !== null).length >= some.length * 0.6) {
    const v = Float64Array.from(c.raw, (r) => {
        const h = isGap(r) ? null : bare ? undotted(r) : hourOf(r);
        return h === null ? NaN : h % 24;
      }),
      on = [...new Set(v)].filter((x) => x === x).sort((a, b) => a - b);
    if (on.length > 3 && v.filter((x) => x === x).length >= full.length * 0.6) {
      let from = 0,
        gap = 24 - on.at(-1)! + on[0]!;
      for (let i = 1; i < on.length; i++)
        if (on[i]! - on[i - 1]! > gap + 1e-9) {
          gap = on[i]! - on[i - 1]!;
          from = on[i]!;
        }
      if (gap < 3) from = 0;
      out = { num: from ? v.map((x) => (x < from ? x + 24 : x)) : v, from };
    }
  }
  DAYS.set(c, out);
  return out;
}
/** 1, 2, 3 and so on down the rows. */
function numbering(x: Float64Array): boolean {
  if (x.length < 8) return false;
  for (let i = 1; i < x.length; i++) if (x[i]! - x[i - 1]! !== 1) return false;
  return true;
}
type Place = { c: Col; num: Float64Array; v: number; as: Cut["as"]; unit?: string; to?: Cut["to"]; fit: number };
/** Every column of a table a line could stand on, with the line's value in the column's own unit. */
function places(t: Table, l: Line): Place[] {
  const out: Place[] = [],
    cols = t.cols.filter((c) => !c.made && c.raw.length === t.n);
  if (l.as === "clock") {
    const on = cols.flatMap((c) => {
      const d = dayOf(c);
      return d ? [{ c, d }] : [];
    });
    for (const { c, d } of on)
      out.push({
        c,
        num: d.num,
        v: (l.v % 24) + (l.v % 24 < d.from ? 24 : 0),
        as: "clock",
        fit: on.length === 1 ? 1 : 0.4 + 0.6 * fits(l.near, c.name),
      });
    return out;
  }
  const dates = cols.filter((c) => c.type === "date" && c.num && c.grain !== "time");
  if (l.as === "date") {
    for (const c of dates) {
      let lo = Infinity,
        hi = -Infinity;
      for (const v of c.num!) {
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      const y0 = new Date(lo * 864e5).getUTCFullYear(),
        y1 = new Date(hi * 864e5).getUTCFullYear();
      for (const y of l.day!.y ? [l.day!.y] : y1 - y0 < 3 ? Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i) : []) {
        const v = dayNumber(y, l.day!.m, l.day!.d);
        if (v !== null && v >= lo && v <= hi) {
          out.push({ c, num: c.num!.map(Math.floor), v, as: "date", fit: dates.length === 1 ? 1 : 0.4 + 0.6 * fits(l.near, c.name) });
          break;
        }
      }
    }
    return out;
  }
  if (l.as === "year") {
    for (const c of dates) if (c.grain === "year") out.push({ c, num: c.num!, v: dayNumber(l.v, 0, 1)!, as: "date", fit: 1 });
    for (const c of cols) if (c.num && c.type !== "date" && /\byear|\bdate/i.test(c.name)) out.push({ c, num: c.num, v: l.v, as: "number", fit: 1 });
    return out;
  }
  const time = !!l.unit && !!PER_SECOND[l.unit] && !/^(?:day|week)$/.test(l.unit),
    nums = cols.filter((c) => c.num && ["number", "order", "group"].includes(c.type) && !numbering(c.num));
  for (const c of cols) {
    const h = fits(l.near, c.name),
      typed = nums.includes(c) ? null : time ? lengths(c.raw, c.name, l.unit === "h" ? "h" : "min", l.unit === "s") : null;
    if (typed) {
      out.push({
        c,
        num: typed,
        v: l.v * factor(l.unit!, l.unit === "h" ? "h" : "min")!,
        as: "number",
        unit: l.unit === "h" ? "h" : "min",
        fit: 0.6 + 0.4 * h,
      });
      continue;
    }
    if (!nums.includes(c)) continue;
    const heading = spoken(c.name),
      own = c.unit ?? timeIn(c.name) ?? ["day", "week", "month", "year"].find((u) => heading.has(u) || heading.has(`${u}s`)),
      unit = l.unit && (TIMED[l.unit] ?? l.unit),
      mine = own && (TIMED[own] ?? own);
    // An age is in years, and "under 18" doesn't say so.
    if (unit && mine) {
      const k = factor(unit, mine);
      if (k === null) {
        if (!(unit === "%" && /points/.test(mine))) continue;
      }
      out.push({
        c,
        num: c.num!,
        v: Number((l.v * (k ?? 1)).toPrecision(12)),
        as: "number",
        ...(c.unit ? { unit: c.unit } : {}),
        ...(c.unit && k !== null && Math.abs(k - 1) > 1e-9 ? { to: { by: 1 / k, unit: /^(?:day|week)$/.test(unit) ? `${unit}s` : unit } } : {}),
        fit: 0.7 + 0.3 * h,
      });
      continue;
    }
    const word =
      !!l.noun && [...heading].some((w) => w === l.noun!.toLowerCase() || `${w}s` === l.noun!.toLowerCase() || w === `${l.noun!.toLowerCase()}s`);
    out.push({
      c,
      num: c.num!,
      v: l.v,
      as: "number",
      ...(c.unit ? { unit: c.unit } : {}),
      fit: Math.min(1, (word ? 0.9 : unit ? 0.15 + 0.6 * h : 0.2 + 0.7 * h) + (nums.length === 1 ? 0.3 : 0)),
    });
  }
  return out;
}

/** "9 am", with everything before it counted, is "before 9 am". */
const sided = (op: Cut["op"], as: Cut["as"], name: string) =>
  (as === "number"
    ? { "<": `under ${name}`, "<=": `${name} or less`, ">": `over ${name}`, ">=": `${name} or more` }
    : { "<": `before ${name}`, "<=": `by ${name}`, ">": `after ${name}`, ">=": `from ${name} on` })[op];
/** "Under 18s" are people, unless the file has a column of seconds. */
function aged(t: Table, l: Line): Line {
  if (l.unit !== "s" || !/^\d{1,3}s$/.test(l.name) || t.cols.some((c) => !!PER_SECOND[c.unit ?? timeIn(c.name) ?? ""])) return l;
  const { unit, ...rest } = l;
  return { ...rest, name: l.name.slice(0, -1) };
}
/** The most lines cut on one table. Each is a try, and each try costs. */
const MOST = 10;
/**
 * Yes-or-no columns made at the lines the words draw, for the search alone. Each line's weight is dealt out among its columns,
 * its sides and the readings on it. Where the words say which side counts, the other side is never tried: the picture would put
 * their words on the wrong readings.
 */
export function splitCols(t: Table, lines: Line[]): Col[] {
  if (t.n < 6) return [];
  const out: Col[] = [];
  for (const said of lines) {
    const l = aged(t, said),
      at = places(t, l).filter((p) => p.fit > 0.1),
      best = Math.max(0, ...at.map((p) => p.fit)),
      sum = at.reduce((s, p) => s + p.fit ** 2, 0);
    if (!at.length) continue;
    for (const p of at) {
      let lo = 0,
        on = 0,
        hi = 0;
      const e = 1e-9 * Math.max(1, Math.abs(p.v));
      for (let i = 0; i < t.n; i++) {
        const x = p.num[i]!;
        if (x !== x) continue;
        if (Math.abs(x - p.v) <= e) on++;
        else if (x < p.v) lo++;
        else hi++;
      }
      if (!(lo + on) || !(hi + on) || (!lo && !hi)) continue;
      const w = 100 * (0.25 + 0.75 * l.said) * best * (p.fit ** 2 / sum);
      for (const side of ["under", "over"] as const)
        for (const inn of [true, false]) {
          const s = !l.side ? 0.5 : l.side === side ? 1 : 0,
            i = !on ? (inn === !!l.on ? 1 : 0) : l.side === side ? (inn === l.on ? 0.75 : 0.25) : 0.5,
            n = (side === "under" ? lo : hi) + (inn ? on : 0);
          if (!s || !i || !n || n === lo + on + hi) continue;
          const op = `${side === "under" ? "<" : ">"}${inn ? "=" : ""}` as Cut["op"],
            yes = (x: number) => (Math.abs(x - p.v) <= e ? inn : side === "under" ? x < p.v : x > p.v),
            lv = Int16Array.from(p.num, (x) => (x !== x ? -1 : yes(x) ? 1 : 0)),
            base = plainName(p.c.name) || p.c.name,
            name = squash(
              `${base}, ${l.say.replace(/[<>=!{}]/g, " ")}${(l.side === side && inn === l.on) || !on ? "" : inn ? ", with it" : ", without it"}`,
            );
          out.push({
            name,
            short: name,
            type: "group",
            dp: 0,
            raw: p.c.raw,
            levels: ["No", "Yes"],
            lv,
            gaps: lv.filter((k) => k < 0).length,
            made: `"${p.c.name}" cut at a line the write-up names`,
            cut: {
              of: p.c.name,
              as: p.as,
              op,
              v: p.v,
              told: l.v,
              ...(p.to ? { to: p.to } : {}),
              ...(p.unit ? { unit: p.unit } : {}),
              name: l.name,
              say: l.side ? l.say : sided(op, p.as, l.name),
              ...(on && l.side === side && inn !== !!l.on ? { exact: inn ? ("in" as const) : ("out" as const) } : {}),
              num: p.num,
              w: w * s * i,
              plain:
                l.said >= 0.75 && p.fit >= 0.65
                  ? l.said >= 0.85
                    ? 0.9
                    : 0.7
                  : l.said >= 0.7 && p.fit >= 0.65
                    ? 0.6
                    : l.said >= 0.5 && p.fit >= 0.5
                      ? 0.4
                      : 0,
            },
          });
        }
    }
  }
  return out.sort((a, b) => b.cut!.w - a.cut!.w).slice(0, MOST);
}
/** The rows with a reading on the scale a line stands on. */
export const placed = (c: Col, i: number): boolean => (c.cut ? c.lv![i]! >= 0 : has(c, i));
