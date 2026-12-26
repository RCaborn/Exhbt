import { DOWNS, isUnit, MONTH, noArrow, normaliseUnit, outOf, sizeIn, sizeOf, squash } from "./num";

/**
 * Numbers as people type them, in a cell and in a sentence: "(1.8)", "£1,665", "600+", "<0.1", "58 (approx)",
 * "14.57 s", "3.2 ± 0.1", "4 of 31", "two". Each keeps the way it was written, because that is how it is printed.
 */
export type Written = {
  v: number;
  /** Decimal places as written. */
  dp: number;
  /** As written, without a unit in letters, a star, or the words round it: "(1.8)", "600+", "<0.1", "£1,665", "67%". */
  text: string;
  bound?: "+" | "<" | ">" | "~";
  /** "%", "£", "s", "kN": stuck to the number or right after it. */
  unit?: string;
  /** The number stands alone in brackets. A loss, or a spread: the table says which. */
  held?: boolean;
  /** The ± written after it, and the whole of it as it was typed: "21.4 ± 1.2". */
  pm?: number;
  typed?: string;
  /** "1.95 × 10⁻³" is worth 0.00195, and a heading that says "k × 10³" makes it 1.95. */
  bare?: number;
  /** Where it starts in the string it was read from, and where it ends. */
  at: number;
  end: number;
};

const ONES = [
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
    "thirteen",
    "fourteen",
    "fifteen",
    "sixteen",
    "seventeen",
    "eighteen",
    "nineteen",
  ],
  TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const ONE = ONES.join("|"),
  TEN = TENS.slice(2).join("|");
const WORDS = new RegExp(
  `(?<![A-Za-z-])(?:(?:(a|one|two|three|four|five|six|seven|eight|nine)\\s+hundred(?:\\s+and\\s+)?)?(?:(${TEN})(?:[- ](${ONES.slice(1, 10).join("|")}))?|(${ONE}))?)(?![A-Za-z]|-(?!and))`,
  "gi",
);
/** "twenty-three" as 23, "a hundred and four" as 104. Null for anything else. */
export function wordNumber(s: string): number | null {
  const t = squash(s),
    m = [...t.matchAll(WORDS)].find((q) => q[0] && q[0].length === t.length);
  return m ? worth(m) : null;
}
function worth(m: RegExpMatchArray): number | null {
  const [h, t, o, one] = [m[1], m[2], m[3], m[4]].map((x) => x?.toLowerCase());
  if (!h && !t && !one) return null;
  return (
    (h ? (h === "a" ? 1 : ONES.indexOf(h)) * 100 : 0) + (t ? TENS.indexOf(t) * 10 : 0) + (o ? ONES.indexOf(o) : 0) + (one ? ONES.indexOf(one) : 0)
  );
}

const SIGN = "[-+\\u2212\\u2013]",
  BODY = "(?:\\d{1,3}(?:,\\d{3})+(?!\\d)|\\d+)(?:\\.\\d+)?|\\.\\d+";
const LEAD =
  "(?:([<>\\u2264\\u2265~\\u2248])|\\b(less than|under|below|fewer than|up to|more than|over|above|at least|about|around|approx(?:imately|\\.)?|roughly|nearly|almost|just over|just under|some|c\\.|ca\\.)\\s)?";
const NUMBER = new RegExp(
  `${LEAD}\\s*((?:([£$€])\\s*)?(\\()?\\s*(${SIGN})?\\s*([£$€])?\\s*(${SIGN})?\\s*(${BODY}))(?:[eE]([-+]?\\d{1,2})(?![A-Za-z\\d]))?`,
  "g",
);
const HIGH = "\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079";
/** × 10⁻³, x 10^-3. */
const POWER = /^\s?[×x*]\s?10\s?(?:\^|\*\*)?\s?([-\u2212\u207b]?)([\d\u2070\u00b9\u00b2\u00b3\u2074-\u2079]{1,2})(?!\d)/;
const LESS = /^(?:<|≤|less than|under|below|fewer than|up to|just under)$/,
  MORE = /^(?:>|≥|more than|over|above|at least|just over)$/;

/** Every number in a cell or a sentence, in order. A name with digits in it ("P05", "H1", "CO2") holds none. `comma` reads "1,5" as one and a half. */
export function written(
  raw: string,
  comma = false,
  /** It is one cell of a table, where a B is a billion and no blood group. */ cell = false,
): Written[] {
  const s = comma ? raw.replace(/(?<![\d.])(\d+),(\d+)(?![\d,])/g, "$1.$2") : raw,
    out: Written[] = [];
  let done = 0;
  for (const m of s.matchAll(NUMBER)) {
    const core = m[3]!,
      body = m[9]!,
      start = m.index + m[0].indexOf(core),
      digits = start + core.length - body.length;
    if (digits < done) continue;
    const before = s.slice(0, digits),
      signs = [m[6], m[8]].filter(Boolean) as string[],
      money = m[4] ?? m[7],
      prev = signs.length || m[5] || money ? "" : before.slice(-1);
    // Part of a name, a time or a version: "P05", "12:30", "3.4.1", "#4".
    if (/[A-Za-z_\u00b2\u00b3#]/.test(prev) || (/\d[.:,]$/.test(before) && !signs.length)) continue;
    let end = digits + body.length,
      v = Number(body.replace(/,/g, "")),
      dp = body.split(".")[1]?.length ?? 0,
      bare: number | undefined;
    if (m[10]) {
      end += /^[eE][-+]?\d+/.exec(s.slice(end))![0].length;
      v *= 10 ** Number(m[10]);
      dp = Math.max(0, dp - Number(m[10]));
    }
    if (/^(?::\d|\.\d|(?:st|nd|rd|th)\b)/.test(s.slice(end))) continue;
    // A dash after a letter joins a name, and one between two numbers makes a range. Any other is a minus.
    const sign = signs.find((q) => q !== "+"),
      where = sign ? s.lastIndexOf(sign, digits) : -1,
      front = s.slice(0, Math.max(0, where)),
      joined = !!sign && (/[A-Za-z)\d%]$/.test(front) || (/[\d%]\s$/.test(front) && /^\s/.test(s.slice(where + 1))));
    let from = joined ? digits : start;
    if (sign && !joined) v = -v;
    else if (new RegExp(`[${DOWNS}]\\ufe0f?\\s?$`).test(s.slice(0, start))) v = -v;
    const power = POWER.exec(s.slice(end));
    if (power) {
      const k = Number([...power[2]!].map((c) => (HIGH.includes(c) ? HIGH.indexOf(c) : c)).join("")) * (power[1] ? -1 : 1);
      bare = v;
      v *= 10 ** k;
      dp = Math.max(0, dp - k);
      end += power[0].length;
    }
    let unit: string | undefined = money,
      stop = end;
    const big = money ? /^\s?(k|m|bn|million|billion|thousand)\b/i.exec(s.slice(end)) : null;
    if (big) {
      unit = `${money}${big[1]!.toLowerCase().replace("million", "m").replace("billion", "bn").replace("thousand", "k")}`;
      end += big[0].length;
      stop = end;
    }
    // "12.4K" views and "3k": thousands. "300K" is a temperature.
    const k = money || power || m[10] ? null : (dp ? /^[kK](?![A-Za-z\d/])/ : /^k(?![A-Za-z\d/])/).exec(s.slice(end));
    if (k) {
      v = Number((v * 1000).toPrecision(12));
      dp = Math.max(0, dp - 3);
      end += 1;
      stop = end;
    }
    const pc = /^\s?(?:%|per ?cent\b)/.exec(s.slice(end));
    if (pc) {
      unit = "%";
      end += pc[0].length;
      if (pc[0].includes("%")) stop = end;
    }
    const plus = /^\s?\+(?!\s?\/?\s?[-\u2212\u2013]?\s?\d)/.exec(s.slice(end));
    if (plus) {
      end += plus[0].length;
      stop = end;
    }
    // The bracket it opened with closes round it, or it was never its own.
    const shut = m[5] && !joined ? /^\s*\)/.exec(s.slice(end)) : null;
    if (shut) {
      end += shut[0].length;
      stop = end;
      const after = /^\s?%/.exec(s.slice(end));
      if (after) {
        unit = "%";
        end += after[0].length;
        stop = end;
      }
    } else if (m[5] && !joined) from = digits - (signs.length ? digits - where : 0);
    let text = power
      ? squash(s.slice(from, stop))
      : s
          .slice(from, stop)
          .replace(/\s+/g, "")
          .replace(/percent$/i, "%");
    // "860K", "1.9M" and "2.4 billion": what the letter is worth is the unit, as "£m" is.
    const size =
        unit || k || power || m[10] || plus
          ? null
          : (cell ? /^(?:[KMB]|bn)(?![A-Za-z\d/])|^\s?(?:thousand|million|billion)s?\b|^\s(?:[KM]|bn)$/ : /^(?:M|bn)(?![A-Za-z\d/-])/).exec(
              s.slice(end),
            ),
      large = size ? sizeIn(size[0].trim()) : undefined;
    if (large) {
      const word = size![0].trim();
      unit = large;
      bare = Number((v * sizeOf(large)!).toPrecision(12));
      end += size![0].length;
      text += word.length > 2 ? ` ${word}` : word;
    }
    let pm: number | undefined;
    const spread = () => {
        const q = pm === undefined ? /^\s?(?:±|\+\s?\/\s?[-\u2212\u2013]|\+[-\u2212\u2013])\s?(\d+(?:\.\d+)?)(\s?%)?/.exec(s.slice(end)) : null;
        if (q) {
          pm = Number(q[1]);
          end += q[0].length;
          if (q[2] && !unit) {
            unit = "%";
            text += "%";
          }
        }
        return !!q;
      },
      its = () => {
        const u = /^\s?([A-Za-zµ°Ω][A-Za-zµ°Ω\d²³⁻¹/^]{0,9})(?![A-Za-z])/.exec(s.slice(end));
        if (u && isUnit(u[1]!) && !/^\s(?:a|A|I)$/.test(u[0]) && (!unit || normaliseUnit(u[1]!) === unit)) {
          unit = normaliseUnit(u[1]!);
          end += u[0].length;
        }
      };
    spread();
    if (!unit) its();
    if (spread() && unit) its();
    const loose = /^\s?(?:\(\s?(?:approx\.?|approximately|est\.?|estimated)\s?\)|(?:approx\b\.?|approximately|ish\b|or so\b|est\b\.?))/i.exec(
      s.slice(end),
    );
    if (loose) end += loose[0].length;
    // A bound said in words belongs to the sentence round it. A mark is part of how the number is written.
    const bound = plus
      ? "+"
      : m[1]
        ? LESS.test(m[1])
          ? "<"
          : MORE.test(m[1])
            ? ">"
            : "~"
        : loose || (m[2] && !LESS.test(m[2].toLowerCase()) && !MORE.test(m[2].toLowerCase()))
          ? "~"
          : undefined;
    if (m[1]) text = `${m[1] === "≈" ? "~" : m[1]}${text}`;
    done = end;
    out.push({
      v,
      dp,
      text,
      ...(bound ? { bound } : {}),
      ...(unit ? { unit } : {}),
      ...(shut ? { held: true } : {}),
      ...(pm !== undefined ? { pm, typed: squash(s.slice(from, end)) } : {}),
      ...(bare !== undefined ? { bare } : {}),
      at: from,
      end,
    });
  }
  for (const m of s.matchAll(WORDS)) {
    if (!m[0].trim()) continue;
    const v = worth(m),
      before = s.slice(0, m.index),
      after = s.slice(m.index + m[0].length);
    // "The new one", "no one", "one another": a word that stands for a thing.
    if (
      v === 1 &&
      ((/\b(?:the|this|that)\s(?:[a-z]+\s){0,2}$/i.test(before) &&
        /^\s+(?:is|was|has|had|did|does|with|by|that|which|we|i|he|she|they|it)\b/i.test(after)) ||
        (/\b(?:the|this|that|no|any|every|each|which|another|other|new|old|good|bad|big|small|first|last|next|right|wrong|[a-z]+er|[a-z]+est)\s$/i.test(
          before,
        ) &&
          !/^\s+(?:of|in|out|person|day)\b/i.test(after)) ||
        (/^(?:\s*(?:$|[.,;:!?)])|\s+(?:another|or two|day\b(?! of)))/i.test(after) && /[a-z]\s$/i.test(before)))
    )
      continue;
    if (v !== null) out.push({ v, dp: 0, text: m[0].trim(), at: m.index, end: m.index + m[0].length });
  }
  return out.sort((a, b) => a.at - b.at);
}

const CLOCK = /^(\d{1,3}):([0-5]\d)(?::([0-5]\d))?(\.\d+)?$/,
  SPOKEN =
    /^(\d{1,3})\s?(h|m)(?:(?:ou)?rs?|ins?|inutes?)?\s?(\d{1,2}(?:\.\d{1,3})?)\s?(m|s)(?:ins?|inutes?|ecs?|econds?)?(?:\s?(\d{1,2}(?:\.\d{1,3})?)\s?s(?:ecs?|econds?)?)?$/i;
/** "7 h 42" says its minutes without a word for them. */
const whole = (s: string) => (/^\d{1,3}\s?h(?:(?:ou)?rs?)?\s?[0-5]\d$/i.test(s) ? `${s} m` : s);
/** "7:42" and "1h 20m" count minutes or hours, when the numbers copied are written that way. Nothing else in the file is read so: "14:05" is a time of day anywhere else. */
export type Clock = "min" | "h";
/** Which of the two a list of values is in, or nothing when they are plain numbers. */
export function clockOf(values: string[], measure: string): Clock | undefined {
  const v = values.map(squash).filter(Boolean);
  if (!v.length || v.filter((s) => CLOCK.test(s) || SPOKEN.test(whole(s))).length < v.length * 0.6) return undefined;
  if (
    /\bhours?\b|\bhrs?\b|\bh:mm|\bo'?clock\b|\btime of (?:day|night)|\b(?:sun|moon)(?:rise|set)\b|\b(?:bed|wak\w*|arriv\w*|start|finish) ?time/i.test(
      measure,
    )
  )
    return "h";
  if (/\bmin/i.test(measure)) return "min";
  return v.some((s) => /:\d\d:/.test(s) || /^\d+\s?h/i.test(s)) ? "h" : "min";
}
export function clocked(raw: string, as: Clock): Written | null {
  const s = squash(raw),
    m = CLOCK.exec(s),
    q = m ? null : SPOKEN.exec(whole(s));
  if (!m && !q) return null;
  const long = m ? !!m[3] || as === "h" : q![2]!.toLowerCase() === "h";
  const mins = m
    ? long
      ? Number(m[1]) * 60 + Number(m[2]) + (Number(m[3] ?? 0) + (m[3] ? Number(m[4] ?? 0) : 0)) / 60
      : Number(m[1]) + (Number(m[2]) + Number(m[4] ?? 0)) / 60
    : long
      ? Number(q![1]) * 60 + Number(q![3]) + Number(q![5] ?? 0) / 60
      : Number(q![1]) + Number(q![3]) / 60;
  // A tenth of a second is a six-hundredth of a minute.
  const fine = m?.[4] ? m[4].length - 1 : (q?.[3]!.split(".")[1]?.length ?? 0);
  return {
    v: Math.round((as === "h" ? mins / 60 : mins) * (fine ? 1e7 : 1e4)) / (fine ? 1e7 : 1e4),
    dp: fine ? Math.min(6, 2 + fine + (as === "h" ? 2 : 0)) : 2,
    text: s,
    at: 0,
    end: s.length,
  };
}
/** "3-4" and "10 to 12" stand between their ends, and print as they were typed. */
export function between(raw: string): Written | null {
  const m = /^([£$€]?)(\d+(?:\.\d+)?)\s?([%£a-zA-Z]{0,3})\s?(?:-|\u2013|to)\s?[£$€]?(\d+(?:\.\d+)?)\s?([%a-zA-Z]{0,4})$/.exec(squash(raw));
  if (!m || Number(m[4]) <= Number(m[2])) return null;
  const dp = Math.max(m[2]!.split(".")[1]?.length ?? 0, m[4]!.split(".")[1]?.length ?? 0) + 1;
  return { v: Math.round(((Number(m[2]) + Number(m[4])) / 2) * 1e6) / 1e6, dp, text: squash(raw), at: 0, end: raw.length };
}

const NOT_ONE = new RegExp(
  `^\\d{1,4}[/.-]\\d{1,2}[/.-]\\d{1,4}\\b|^\\d{1,2}(?:st|nd|rd|th)?[ -]${MONTH}\\b|^\\d{1,2}:\\d\\d\\b|^\\d+(?:\\.\\d+)?\\s?[-\\u2013]\\s?\\d+(?:\\.\\d+)?(?:\\s?[A-Za-z%]+)?$|^\\d+(?:\\.\\d+)?\\s?to\\s?\\d+(?:\\.\\d+)?`,
  "i",
);
const LOOSE_WORD =
  /\b(?:of|out|from|to|and|approx|approximately|about|est|estimated|ish|per|less|more|fewer|than|under|over|above|below|or|so|c|ca|sd|se|n|p|r|e|day|days|d|hours?|mins?|minutes?|secs?|seconds?)\b\.?/gi;
/** A cell that is a number and not a name with one in it: the number first, then any other it holds ("14 (67%)", "30/40"). Empty for words, dates and ranges. */
export function cellNumbers(raw: string, comma = false, clock?: Clock): Written[] {
  const time = clock ? clocked(raw, clock) : null;
  if (time) return [time];
  let s = squash(raw);
  if (!s || s.length > 60 || !/\d/.test(s) || (NOT_ONE.test(s) && !(outOf(s) && /^\d+\.\d+\s?\//.test(s)))) return [];
  s = noArrow(s) ?? s;
  // "6th" is a place in a race.
  if (/^\d{1,3}(?:st|nd|rd|th)=?$/i.test(s)) return [{ v: parseInt(s), dp: 0, text: s, at: 0, end: s.length }];
  if (/^[£$€(\u2212-]*\d{1,3}(?: \d{3})+(?:\.\d+)?\)?$/.test(s)) s = s.replace(/ (?=\d{3})/g, ",");
  const all = written(s, comma, true).filter((w) => /\d/.test(w.text));
  if (!all.length || all.length > 4) return [];
  // Between and round the numbers there may be a unit, a mark, a word or two. More than that is a sentence or a name.
  let left = "",
    from = 0;
  for (const w of all) {
    left += ` ${s.slice(from, w.at)}`;
    from = Math.max(from, w.end);
  }
  left += ` ${s.slice(from)}`;
  const words = left.replace(LOOSE_WORD, " ").match(/[A-Za-z]+/g) ?? [];
  if (
    words.length > 1 ||
    (words[0]?.length ?? 0) > 12 ||
    (/^\s*[A-Za-z]/.test(s) &&
      !/^\s*(?:less|more|fewer|under|over|about|approx|around|c\.|ca\.|n\s*=|p\s*[=<]|r\s*=|nearly|almost|up to|at least|below|above)/i.test(s))
  )
    return [];
  return all;
}

const APART =
    /^\s*(?:percentage[\s-]+points?|%[\s-]*points?|pp\b|(?:%|\S+)?\s*(?:more|less|fewer|higher|lower|quieter|louder|faster|slower|longer|shorter|larger|smaller|bigger|better|worse|cooler|warmer|times|apart|gap|difference|above|below|over|under)\b)/i,
  MOVED =
    /\b(?:by|rose|risen|fell|fallen|grew|grown|gained?|gains|lost|loses?|adds?|added|saved?|saves|dropped|drops?|cuts?|climbed|shrank|slipped)\s+(?:only |just |about |around |nearly |almost |over |some |roughly |a further )?$/i,
  OF_CHANGE =
    /\b(?:changes?|changed|gains?|gained|loss|losses|lost|growth|grown|rises?|falls?|drops?|increases?|decreases?|differences?|gaps?|savings?|saved|reductions?|added|extra)\b/i;
/**
 * Whether a number of a sentence says how far apart two readings are, or how far one moved, and is no reading itself: "20.5 dB quieter", "2.7 times", "rose 12.5 points", "beaten by 159 ms". Over a scale in %
 * every number of points is one. Where what is measured is a change itself ("Weight lost, kg"), "lost 2.5 kg" is the reading.
 */
export function isDistance(words: string, w: Pick<Written, "at" | "end">, of: { unit?: string; measure?: string } = {}): boolean {
  const after = words.slice(w.end);
  return (
    APART.test(after) ||
    (of.unit === "%" && /^[\s-]*points?\b/i.test(after)) ||
    (MOVED.test(words.slice(0, w.at)) && !OF_CHANGE.test(of.measure ?? ""))
  );
}
