import type { PlotData, Recipe } from "@/lib/graphs/recipe";
/** A small dictionary that answers to its own words and no others: a racing team is a "constructor", and so is every plain object. */
/** What a book made by someone else holds under a name, and nothing for "constructor" or "toString" where it has no such entry of its own. */
export const own = <T,>(o: Readonly<Record<string, T>>, k: string): T | undefined => (Object.hasOwn(o, k) ? o[k] : undefined);
export const book = <T,>(o: Record<string, T>): Record<string, T> => Object.assign(Object.create(null) as Record<string, T>, o);

export type Weight = "r" | "b" | "f"; // regular, bold, the figures face
export type Measure = (text: string, size: number, weight: Weight) => number;

/** Advance widths at 100px, from the app's own Inter 400 and 600 and Bricolage 600, for the characters from space to ~. */
const W: Record<Weight, number[]> = {
  r: [
    28, 29, 47, 63, 64, 98, 64, 30, 36, 36, 50, 66, 29, 46, 29, 36, 63, 41, 61, 62, 65, 59, 62, 57, 62, 62, 29, 30, 66, 66, 66, 51, 97, 69, 65, 73,
    72, 60, 59, 75, 74, 27, 57, 67, 57, 90, 75, 76, 64, 76, 64, 64, 65, 74, 69, 99, 68, 68, 63, 36, 36, 36, 47, 46, 32, 56, 61, 57, 61, 58, 37, 61,
    59, 24, 24, 55, 24, 88, 59, 60, 61, 61, 38, 53, 33, 59, 56, 82, 55, 56, 55, 43, 33, 43, 66,
  ],
  b: [
    25, 32, 52, 64, 65, 100, 66, 33, 37, 37, 54, 67, 32, 47, 32, 38, 66, 42, 62, 64, 67, 61, 64, 58, 64, 64, 32, 33, 67, 67, 67, 54, 100, 73, 66, 74,
    72, 61, 59, 75, 75, 28, 58, 70, 57, 92, 76, 77, 65, 77, 65, 65, 66, 74, 73, 102, 72, 71, 65, 37, 38, 37, 48, 47, 35, 57, 62, 58, 62, 59, 39, 63,
    61, 26, 26, 57, 26, 90, 61, 61, 62, 62, 40, 55, 35, 61, 59, 84, 57, 59, 57, 45, 36, 45, 67,
  ],
  f: [
    21, 24, 30, 59, 57, 92, 68, 16, 28, 28, 41, 49, 16, 30, 20, 34, 59, 28, 54, 56, 58, 56, 59, 48, 60, 59, 20, 20, 49, 49, 49, 40, 90, 63, 59, 63,
    62, 53, 51, 65, 63, 22, 31, 60, 45, 80, 67, 66, 57, 66, 60, 58, 51, 62, 61, 90, 59, 57, 54, 28, 33, 28, 52, 57, 28, 52, 56, 53, 56, 53, 35, 55,
    54, 21, 22, 52, 21, 84, 54, 56, 56, 56, 37, 50, 35, 54, 52, 78, 51, 53, 46, 32, 20, 33, 49,
  ],
};
/**
 * A width the server can trust: the real advances, plus a little for a face that hasn't loaded or runs wide.
 * `one` is the least room any figure takes in the look's own faces, in hundredths of the letter size. Ours has a narrow 1. In a face whose
 * figures all stand equally wide, a 1 takes twice as much, and "11" would run into the words after it.
 */
export const guess =
  (wide: number, one = 0): Measure =>
  (text, size, weight) => {
    const by = wide * (weight === "f" ? 1.1 : 1.02);
    let sum = 0;
    for (const ch of text) {
      const w = (W[weight][ch.charCodeAt(0) - 32] ?? 64) * by;
      sum += ch >= "0" && ch <= "9" ? Math.max(w, one) : w;
    }
    return (sum / 100) * size;
  };

/** After the 2 or the 3 of a unit comes no letter and no figure, but for "W/m2K", and it stands in no file's name: "run cm3.csv". */
const ENDS = "(?!(?!K(?![\\p{L}\\p{N}]))[\\p{L}\\p{N}_]|[\\p{L}\\p{N}_ -]{0,40}\\.(?:csv|tsv|xlsx?|ods|txt|md|docx?|pdf|json|ipynb|png|jpe?g)\\b)";
const LONG = "(?:[n\u00b5\u03bcucmdkK]?m|ft|yd|in|mi)",
  PER_SECOND = new RegExp(`(?<=(?<![\\p{L}_])m/)(s\\^?)(2)${ENDS}`, "gu");
/** "km2" by itself could be the second kilometre and "m2" a name, so it needs a number, "per" or a stroke before it, an area or a volume, a stroke or "per" after it, or a caret of its own: "cm^3". */
const LENGTH = new RegExp(
    `(?:(?<=(?:(?:(?<![\\p{L}\\p{N}_.])|(?<=\\d\\s?[x\u00d7]\\s?))[\\d.,]*\\d|(?<!\\p{L})(?:[Pp]er|[Ee]ach|[Ee]very|[Aa]nd|[Hh]ow many)|[/\u00b7]|(?:[Aa]reas?|[Vv]olumes?|[Ss]pace|[Ff]ootprint|[Dd]ischarge|[Ff]low|[Ff]loor|[Ss]ize|[Cc]apacity)[,:]?(?:\\sin)?)[\\s\u00a0]?[([]?)|(?<![\\p{L}_])(?=${LONG}\\^|${LONG}[23](?:/(?!${LONG}\\d)\\p{L}|\\sper\\s)))(${LONG}\\^?)([23])${ENDS}`,
    "gu",
  ),
  AT_END = new RegExp(`(?<=[([]\\s?(?:in\\s)?)(${LONG})([23])(?=[)\\],])`, "gu"),
  LAST = new RegExp(`(?<=^|,\\s?(?:in\\s)?|\\sin\\s)(${LONG})([23])(?=$|[)\\],])`, "gu");
/** Models m1, m2 and m3, and the kilometres km1, km2 and km3: with a 1 or a 4 beside it, "km2" is one of them. */
const FAMILY = new RegExp(`(?<![\\p{L}\\p{N}_.])(${LONG})[014-9](?![\\p{L}\\p{N}])`, "gu"),
  up = (_: string, u: string, n: string): string => u.replace("^", "") + (n === "2" ? "\u00b2" : "\u00b3");
/** "cm3 s-1", "mol dm-3": no font of ours holds every raised figure, so a unit with a power below nothing stays whole, as it was typed. */
const BELOW =
  /(?<![\p{L}\p{N}_])(?:(?:[kcmdn\u00b5MG]?(?:mol|m|g|s|l|L|J|W|N|Pa|K|V|A|C)|\u00b0C|h|min|day|yr)\^?[-\u2212]?\d?[\s\u00a0\u00b7.]){1,4}[kcmdn\u00b5MG]?(?:mol|m|g|s|l|L|J|W|N|Pa|K|V|A|C|h|min|day|yr)\^?[-\u2212]\d(?:[\s\u00a0\u00b7.][kcmdn\u00b5MG]?(?:mol|m|g|s|l|L|J|W|N|Pa|K|V|A|C)\^?[-\u2212]?\d)*(?![\p{L}\p{N}])/gu;
/**
 * "cm3", "m2" and "km^2" as a printer sets them, with a raised 2 or 3, and only where they are printed: what is matched with the source stays as it was typed.
 * Only these two, which every font we have holds, and only for a length, so CO2 and H2 stay. At the end of a scale's name (`scale`) an "m2" is always the unit.
 */
export function raised(s: string, scale = false): string {
  if (!/(?:m|ft|yd|in|mi|\/s)\^?[23](?!\d)/.test(s)) return s;
  const kin = new Set([...s.matchAll(FAMILY)].map((m) => m[1]!)),
    lift = (all: string, u: string, n: string): string => (kin.has(u) ? all : up(all, u, n));
  const one = (t: string): string => {
    const q = t.replace(PER_SECOND, up).replace(AT_END, lift);
    return (scale ? q.replace(LAST, lift) : q).replace(LENGTH, lift);
  };
  let out = "",
    at = 0;
  for (const m of s.matchAll(BELOW)) {
    out += one(s.slice(at, m.index)) + m[0];
    at = m.index + m[0].length;
  }
  return out + one(s.slice(at));
}
/** What may follow a range of numbers without a space: "5-10mm", "9-5pm". Anything else in letters makes it a code. */
const RANGE =
  /(?<![\w.,:/\u2013\u2212-])(\d[\d,]*(?:\.\d+)?)-(\d[\d,]*(?:\.\d+)?)(?![\d/:\u2013\u2212-]|[.,]\d|\.[a-z]|(?!(?:[mck]?m|[mk]?g|m?s|m?l|h|mins?|hrs?|[ap]m|th|k)\b)[A-Za-z_])/g;
/**
 * Typed marks as a printer sets them, only where they are drawn: \u2019 and \u201c \u201d for straight ones, \u2212 before a number below nothing, and \u2013 between two numbers that make a range.
 * A date, a code, a phone number, a file's name, and feet and inches stay as they were typed.
 */
export function typeset(typed: string): string {
  const s = raised(typed);
  if (!/['"-]/.test(s)) return s;
  return s
    .replace(/(^|[\s(\u00a3$\u20ac])-(?=[\d.,]*\d(?!(?:\d|[.,]\d))(?!(?!(?:[mck]?m|[mk]?g|m?s|m?l|h|k|C|F)\b)[A-Za-z_]))/g, "$1\u2212")
    .replace(/(^|[\s([\u2013\u2014])"(\S(?:[^"]*\S)?)"/g, "$1\u201c$2\u201d")
    .replace(/(^|[\s([\u2013\u2014])"(?=\S)/g, "$1\u201c")
    .replace(/(?<=[\p{L}.,!?%)])"/gu, "\u201d")
    .replace(/(?<=\p{L})'(?=\p{L})|(?<=\d)'(?=s\b)/gu, "\u2019")
    .replace(/(^|[\s([\u201c])'(\S(?:[^']*\S)?)'(?![\p{L}\d])/gu, "$1\u2018$2\u2019")
    .replace(/(?<=[\p{L}.,!?])'/gu, "\u2019")
    .replace(/(^|[\s(])'(?=\d\ds?\b)/g, "$1\u2019")
    .replace(RANGE, (all, a: string, b: string) => {
      const [x, y] = [a, b].map((t) => Number(t.replace(/,/g, ""))) as [number, number],
        digits = (t: string) => t.replace(/\D/g, "").length,
        year = /^(?:1[5-9]|20)\d\d$/.test(a) && /^\d\d$/.test(b);
      // "2023-24" is two years, and "2023-10" may be October.
      if (year) return y > 12 && y > x % 100 ? `${a}\u2013${b}` : all;
      if (/^0\d/.test(a) || /^0\d/.test(b) || !(x < y) || (Math.max(digits(a), digits(b)) > 4 && !/[,.]/.test(a + b))) return all;
      return `${a}\u2013${b}`;
    });
}
export const esc = (s: string) => typeset(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Fewest lines that fit `max`, with the lines kept near the same length. */
/** The shorter ways to say how it was tested, longest first: whole phrases from the front that still say what was done to what. "Randomly drawn plots" alone says neither. A list is never cut in two, and nor is a test from what it was compared with. */
export function clauses(s: string): string[] {
  const cuts = [...s.matchAll(/[;.,](?=\s)/g)].map((q) => q.index).reverse();
  return cuts
    .map((k) => s.slice(0, k))
    .filter((t, i) => {
      const rest = s.slice(cuts[i]!).replace(/^[;.,\s]+/, "");
      return (
        says(t) &&
        !(s[cuts[i]!] === "," && (listed(t, rest) || /^(?:against|versus|vs|compared|relative|set)\b/i.test(rest))) &&
        !/^(?:but|except|not|only|without|all but|unless|although|though|and|or)\b/i.test(rest) &&
        !(/\b(?:both|either|between|from)\b[^,;]*$/i.test(t) && !/\b(?:both|either|between)\b[^,;]*\b(?:and|or)\b|\bfrom\b[^,;]*\bto\b/i.test(t))
      );
    });
}
/** Its whole sentences only: what a page may show of a line that is too long for it. */
export const sentences = (s: string): string[] => clauses(s).filter((t) => /[;.]/.test(s[t.length]!));
/** Whether a comma stands inside a list: number after number ("20, 40 and 60 s"), or short names up to an "and" ("inns, beer retailers and hotels"). */
function listed(before: string, rest: string): boolean {
  const parts = rest.split(/,\s+/),
    last = before.split(/[,;]\s+/).at(-1)!;
  if (/\d\S*(?:\s?[a-z%\u00b0]{1,3})?$/i.test(last) && /^[-\u2212\u00a3]?\d/.test(rest) && !/^\d[\d,.]*\s+[a-z]{4,}/i.test(rest)) return true;
  for (const p of parts.slice(0, 5)) {
    const n = p.split(/\s+/),
      k = n.findIndex((w) => /^(?:and|or)$/i.test(w));
    if (k >= 0 && k <= 4) return true;
    if (n.length > 4) return false;
  }
  return false;
}
const says = (t: string) =>
  t.split(/\s+/).length > 3 &&
  /\b(?:compar\w*|against|versus|vs|between|with|without|before|after|both|each|every|either|twice|times|per|in|at|on|for|from|by|over|under|than|and|or|to|until|as|[a-z]{2,}ed|read|taken|given|kept|sent|run|held|grown|drawn|put|cut|shown|made|met|seen|set)\b/i.test(
    t,
  );
export function wrap(typed: string, max: number, size: number, weight: Weight, m: Measure): string[] {
  // Before the lines are cut: an "m2" that opens one has lost the "per" that made it a unit, and a quotation mark whose other one stands a line below is an apostrophe.
  const text = /['"]/.test(typed) ? typeset(typed) : raised(typed);
  // "40 h" and "46 MPa" are one word: no line ends between a number and its unit. So are "1 in 120,000" and "3 million".
  const words = text
    .trim()
    .split(/\s+/)
    .reduce<string[]>((out, w) => {
      const p = out.at(-1);
      if (p !== undefined && /\d[\d,.]*$/.test(p) && (UNIT.test(w) || /^(?:thousand|million|billion|trillion)[,;:.)]*$/i.test(w)))
        out[out.length - 1] = `${p} ${w}`;
      else if (/^in$/i.test(p ?? "") && /^\d/.test(w) && /^1$/.test(out.at(-2) ?? "")) out.splice(-2, 2, `1 in ${w}`);
      // "Journal B" and "Run 4" are names, and no line begins with the letter or the number that tells one from the next.
      else if (p !== undefined && /^(?:[A-Z]|\d{1,2})[,;:.)]*$/.test(w) && /^[(\p{Lu}][\p{L}]{2,}$/u.test(p) && m(`${p} ${w}`, size, weight) <= max)
        out[out.length - 1] = `${p} ${w}`;
      else out.push(w);
      return out;
    }, []);
  const fill = (limit: number) => {
    const out: string[] = [];
    for (const w of words) {
      const last = out[out.length - 1];
      if (last !== undefined && m(`${last} ${w}`, size, weight) <= limit) out[out.length - 1] = `${last} ${w}`;
      else out.push(w);
    }
    return out;
  };
  const first = fill(max);
  if (first.length < 2) return first;
  let lo = max * 0.45,
    hi = max;
  for (let i = 0; i < 7; i++) {
    const mid = (lo + hi) / 2;
    if (fill(mid).length <= first.length) hi = mid;
    else lo = mid;
  }
  return fill(hi);
}

const UNIT =
  /^(?:%|\u00b0[CF]?|[kmcn\u00b5]?(?:g|m|l|s|A|V|W|J|N|Pa|Hz|mol|cal)|min|mins|h|hrs?|secs?|[kM]Wh|[MG]Pa|dB|mph|ppm|ppb|rpm|[A-Za-z\u00b5]{1,4}\/[A-Za-z\d\u00b2\u00b3]{1,6})[,;:.)]*$/;

/** How a unit is written in a sentence, so a number never prints it twice. */
export const SPOKEN: Record<string, string> = book({
  ms: "ms|milliseconds?",
  s: "s|secs?|seconds?",
  min: "mins?|minutes?",
  h: "h|hrs?|hours?",
  hr: "h|hrs?|hours?",
  mm: "mm|millimetres?",
  cm: "cm|centimetres?",
  m: "m|metres?",
  km: "km|kilomet(?:re|er)s?",
  g: "g|grams?",
  kg: "kg|kilos?|kilograms?",
  "%": "%|per ?cent|percent(?:age)?",
  points: "(?:percentage )?points?",
  "£": "pounds?",
  "°C": "°C|degrees?",
  "°": "°|degrees?",
  "m/s²": "m/s[2²]|metres? per second",
  "m/s2": "m/s[2²]|metres? per second",
  "m/s": "m/s|metres? (?:per|a|each) second",
  "km/h": "km/h|kilometres? (?:per|an) hour",
  "mg/l": "mg/l|milligrams? (?:per|a) litre",
  J: "J|joules?",
  kJ: "kJ|kilojoules?",
  N: "N|newtons?",
  W: "W|watts?",
  V: "V|volts?",
  ml: "ml|millilitres?",
  l: "l|litres?",
});
const follows = (rest: string, u: string) =>
  new RegExp(
    `^[\\s\u00a0-]*(?:${
      SPOKEN[u] ??
      u
        .replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")
        .replace("2", "[2²]")
        .replace("3", "[3³]")
    })(?![\\w²³/])`,
    "i",
  ).test(rest);
/** The words a year follows. */
const YEARLY = /(?:^|[\s(])(?:c\.|ca\.|circa|in|since|after|before|until|till|during|by|AD)\s*$/i;
/** Whether a sentence has a number in the place of a year: "no event after c. {F1}". */
export const yearIn = (text: string | null | undefined, id: string): boolean =>
  !!text &&
  text
    .split(`{${id}}`)
    .slice(0, -1)
    .some((before) => YEARLY.test(before));
/** Large amounts get their comma: "20000 steps" is "20,000 steps" where 20000 is a number the graph knows. A year, a batch number or anything it doesn't know stays as it was typed. */
export const commas = (text: string, known: readonly { value: number }[]): string =>
  text.replace(/(?<![\d.,:/#{\u2116A-Za-z_-])\d{4,}(?![\d:/}A-Za-z_-]|\.[\da-z]|,\d)/g, (d, at: number, all: string) => {
    const v = Number(d),
      /* "c. 1310", "since 1248": a year too, though a count could be as large. */ year = v < 1400 && YEARLY.test(all.slice(0, at));
    return d[0] !== "0" && !year && (v >= 10000 || v < 1400 || v > 2100) && known.some((q) => Math.abs(q.value) === v) ? number(v) : d;
  });
/**
 * "{F4} busiest" to "20 busiest". A number carries its unit unless the next word is that unit, and a
 * count carries its whole ("5 of 6") unless the words already give one. A slot with no value stays out.
 */
export function fill(text: string, r: Pick<Recipe, "facts" | "stated">): string {
  return raised(
    degrees(
      commas(text, [...r.facts, ...r.stated])
        .replace(/\{([FS]\d+)\}/g, (all, id: string, at: number) => {
          const f = r.facts.find((q) => q.id === id),
            s = f ? undefined : r.stated.find((q) => q.id === id),
            v = f ?? s,
            rest = text.slice(at + all.length),
            before = text.slice(0, at);
          if (!v) return "";
          let t = v.say ?? v.text;
          const u = s ? s.unit : undefined,
            tail = s?.tail;
          // The unit the write-up gives, as it writes it, unless the next words already say it.
          if (tail && !t.includes(tail)) return tailed(rest, tail) ? t : `${t} ${tail}`;
          if (u && !t.includes(u)) t = unit(t, prettyUnit(u));
          const mine = u ?? (/^[^\d]*[\d,.]+\s?(\D+)$/.exec(t)?.[1]?.trim() || undefined);
          // Written out after the number, the unit is the writer's.
          if (mine && !/^[£$€]/.test(mine) && follows(rest, mine))
            t = t.slice(0, Math.max(t.lastIndexOf(mine), t.lastIndexOf(prettyUnit(mine)))).trim();
          if (v.of !== undefined && !(f && f.kind !== "count" && f.kind !== "tail" && f.kind !== "top") && !/%$/.test(t)) {
            const whole =
              /^[\s\u00a0]*(?:[a-z-]+\s){0,3}?(?:out\s)?of\b/i.test(rest) ||
              /\bof (?:the |all |my )?$/i.test(before) ||
              (v.value === v.of && /\b(?:all|all of the|every one of the)\s$/i.test(before));
            if (!whole) t = `${t} of ${number(v.of)}`;
          }
          return t;
        })
        .replace(/\s{2,}/g, " ")
        .trim(),
    ),
  );
}
/** "per 10,000 words" is said by any words that open the same way: "per 10,000", "for every 10,000 words". */
const tailed = (rest: string, tail: string) => {
  const low = rest.toLowerCase().replace(/^[\s\u00a0-]+/, ""),
    t = tail.toLowerCase(),
    per = /^per (\S+)/.exec(t);
  return (
    low.startsWith(t) ||
    (!!per && (/^(?:per|for every|in every|out of every|for each)\b/.test(low) || low.slice(0, 40).includes(per[1]!))) ||
    follows(rest, tail)
  );
};
const prettyUnit = (u: string) => raised(u, true).replace(/^s2\//, "s²/");

const minus = (s: string) => s.replace(/-/g, "\u2212");
export function number(v: number, dp = 0): string {
  const s = Math.abs(v).toFixed(Math.max(0, Math.min(100, dp)));
  const [whole, part] = s.split(".");
  const grouped = whole.length > 3 ? whole.replace(/\B(?=(\d{3})+$)/g, ",") : whole;
  return (v < 0 && Number(s) !== 0 ? "\u2212" : "") + grouped + (part ? `.${part}` : "");
}
/** A run of years is read out, never counted: 2005, where a number would be 2,005. */
export const asYears = (c: { type: string; unit?: string; dp?: number }, vs: readonly (number | null)[]) =>
  c.type === "order" && !c.unit && !c.dp && vs.length > 0 && vs.every((v) => v === null || (v % 1 === 0 && v >= 1400 && v <= 2100));
/** Decimals that read well for a few averages side by side: none from ten up for a column of whole numbers, and enough that no two that differ look the same. */
export function reads(vs: number[], own: number): number {
  const top = Math.max(...vs.map(Math.abs));
  let dp = top >= 100 ? 0 : top >= 10 ? Math.min(own, 1) : Math.min(own + 1, 2);
  while (dp <= own && new Set(vs.map((v) => v.toFixed(own + 1))).size !== new Set(vs.map((v) => v.toFixed(dp))).size) dp++;
  return dp;
}
/** The decimals a step needs: 0.05 needs two. */
export const places = (step: number) => Math.max(0, Math.min(6, -Math.floor(Math.log10(Math.abs(step)) + 1e-9)));

/** What a gradient is for, in words: " a metre", " for each 100 m", " for each 10 of what runs across". */
const EACH: Record<string, string> = book({
  m: "a metre",
  cm: "a centimetre",
  mm: "a millimetre",
  km: "a kilometre",
  kg: "a kilo",
  g: "a gram",
  s: "a second",
  h: "an hour",
  min: "a minute",
  "°C": "a degree",
});
/** One of what runs across, where its heading is a plain plural with no unit: "Sheets" gives "sheet". */
export const oneOf = (name = "") => {
  const n = name.trim().toLowerCase();
  return /^(?:number of )?[a-z]{3,}s(?: of [a-z]+)?$/.test(n) && !/(?:ss|us|is|species|series)$/.test(n)
    ? n
        .replace(/^number of /, "")
        .replace(/ of [a-z]+$/, "")
        .replace(/ies$/, "y")
        .replace(/(ch|sh|x|ss)es$/, "$1")
        .replace(/s$/, "")
    : "";
};
/** A heading that says its unit as a word: "Minutes on hold" goes up by minutes. */
const TOLD = /\b(minutes|hours|days|weeks|months|years|seconds|miles|metres|pounds|degrees|points)\b/i;
export function forEach(step = 1, u?: string, spoken = false, name = ""): string {
  return step === 1
    ? u
      ? (spoken && EACH[u]) || `for each ${unit("1", u).replace(/^1\s(?=\D)/, "")}`
      : oneOf(name)
        ? `for each ${oneOf(name)}`
        : TOLD.test(name)
          ? `for each ${TOLD.exec(name)![1]!.toLowerCase().slice(0, -1)}`
          : "for each 1 more"
    : `for each ${unit(number(step, step % 1 ? places(step) : 0), u)}${!u && TOLD.test(name) ? ` ${TOLD.exec(name)![1]!.toLowerCase()}` : ""}`;
}

const heard = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}%]+/gu, " ")
    .trim();
/** Whether a line may still be printed: no line that was found untrue is (`hushed` in the recipe). */
export const maySay = (line: string, hushed: readonly string[] = []): boolean => !hushed.some((h) => heard(h) === heard(line));
/** A few sentences without those that may not be said. */
export const saidOnly = (text: string, hushed: readonly string[] = []): string =>
  hushed.length
    ? text
        .split(/(?<=[.!?])\s+/)
        .filter((s) => maySay(s, hushed))
        .join(" ")
    : text;

/** Several lines without what may not be said: a line goes whole, or loses the sentence that was found untrue. */
export const linesLeft = (lines: readonly string[], hushed: readonly string[] = []): string[] =>
  hushed.length ? lines.filter((t) => maySay(t, hushed)).flatMap((t) => saidOnly(t, hushed) || []) : [...lines];

/** One word or a few for several things: "part of the house" is "parts of the house". */
export function plural(w: string, n: number): string {
  if (n === 1) return w;
  // "Team of" heads a column of teams, and a note in brackets isn't part of the noun: "teams", "age groups (years)".
  const cut = /^(\S.*?)(?: (?:of|in|on|at|to|for|from|with|by)| (\([^()]*\)))$/i.exec(w);
  // "Children in" is several already, "Paid for" names nothing to have two of, and "Check in" is all one noun.
  if (
    cut &&
    !cut[2] &&
    (/(?:^|\s)(?:people|children|women|men)$/i.test(cut[1]!) || /^(?:paid|went|came|sent|sold|made|lent|[a-z]{2,}[^e\s]ed)$/i.test(cut[1]!))
  )
    return /ed$|^(?:paid|went|came|sent|sold|made|lent)$/i.test(cut[1]!) ? w : cut[1]!;
  if (cut && !/^(?:log|check|sign|drop|plug|add|trade|walk|break|stand|sit) (?:in|on)$/i.test(w))
    return `${/[^s]s$/i.test(cut[1]!) && !cut[2] ? cut[1]! : plural(cut[1]!, n)}${cut[2] ? ` ${cut[2]}` : ""}`;
  const of = /^(\S.*?)( (?:of|in|on|at|for|from|with|per|along|across|under|over|between|through) .+)$/.exec(w);
  if (of) return plural(of[1]!, n) + of[2]!;
  return oddPlural(w)
    ? oddPlural(w)!
    : /(s|x|ch|sh)$/.test(w)
      ? `${w}es`
      : /[^aeiou]y$/.test(w)
        ? `${w.slice(0, -1)}ies`
        : /person$/.test(w)
          ? w.replace(/person$/, "people")
          : `${w}s`;
}
/** "Small dots are", "Dots are" and "Small crosses and diamonds are": the start of the line that says which marks are readings and which their averages. */
const KIND = "(?:dots|circles|crosses|diamonds|squares|triangles|strokes)",
  SMALL = `(?:Small )?${KIND}(?:(?:, ${KIND})* and ${KIND})? are`;
export const READINGS = new RegExp(`^${SMALL} `, "i"),
  COUNTED_READINGS = new RegExp(`^${SMALL} the \\d`, "i"),
  THEIR = new RegExp(`^(${SMALL} .+), bars their \\w+(?=\\.?$)`, "i"),
  LARGE = new RegExp(`^${SMALL} .+, large ones their \\w+\\.?$`, "i");
/** A word of the numbers' own. After "above", "from the" or "against the league" it is about another number. */
const calls = (w: string): RegExp =>
  new RegExp(
    `(?<!\\b(?:above|below|than|from|to|of|over|under|against|versus|vs|near|by|between|root|greenwich)\\.?(?:\\s+(?:the|its|their|an?)(?:\\s+[\\w-]+){0,2})?\\s+)\\b(?:${w})\\b`,
    "i",
  );
const MEDIAN = calls("medians?"),
  MEAN = calls(
    "averag(?:e|es|ed|ing)|avg|mean|means(?!\\s+of\\s+(?:transport|travel|getting|pay|access|escape|support|communicat|production|living|entry))",
  );
/** What words call the numbers under them: "Mean firmness", "Median wait", "averaged over six slices". "Above average", "against the league average" and "root mean square" call them nothing, and "means of transport" is no average. */
export const middleIn = (s = ""): "average" | "median" | undefined => (MEDIAN.test(s) ? "median" : MEAN.test(s) ? "average" : undefined);
/** What the ticks and the tall lines are, each by what it marks and never by its colour, which is the theme's to choose: said under the graph where there is room, and one press away where there isn't. */
export const TICKS = new RegExp(
  `^(?:(?:The tall|Tall|Each tall) (?:ticks?|lines?) |(?:Ticks are|The tick is) |(?:The thick line|Thick lines) |(?:Lines join|The line joins) )|${READINGS.source}`,
  "i",
);
/** What a full page gives up, in turn: which dots were kept, then where the scale starts, then what the marks mean, and last that a grid line is ten times the one before it, which the numbers beside them show. */
const DROPS: readonly RegExp[] = [/chosen evenly$/, /^(?!The scale starts above zero$).* starts (?:at|above) /, TICKS, /^Each grid line is /];
/** How many steps the lines under a graph can be cut by. */
export const CUTS = DROPS.length + 1;
/** The lines under a graph with `few` steps taken out: first what the marks are, and that a scale goes up by times, are said shortly, then DROPS go, a kind at a time. "Small dots are the 453 pots, large ones their averages" goes at the first step, for the line over the graph says it in half the words. The page and the script that redraws it both ask here. `keep` are the ones a drawing can't be read without, where a scale starts when the picture has no scale: they are said shortly and never go, but for the grid lines. */
export const fewer = (lines: readonly string[], few: number, keep: readonly string[] = []): string[] =>
  lines
    .map((t) => ({ t, stays: keep.some((k) => t.startsWith(k)) }))
    .map(({ t, stays }) => ({
      stays,
      t:
        few > 0
          ? t
              .replace(
                /^(Each|The) (tall (?:line|tick)) has 95% of (?:its|the) [^.]+ to (?:the|its) left/,
                (_, w: string, n: string) => `95% lie left of ${w.toLowerCase()} ${n}`,
              )
              .replace(/^The scale is logarithmic(?=\.?$)/, "Log scale")
              .replace(/^(Each grid line is) 10 times the one (?:above|below)(?=\.?$)/, "$1 \u00d710")
              .replace(THEIR, "$1")
              .replace(/^(The (?:upright )?scale starts at .+), not zero(?=\.?$)/, "$1")
          : t,
    }))
    .filter(
      ({ t, stays }) =>
        (stays && !(few >= CUTS && /^Each grid line is /.test(t))) ||
        (!(few > 0 && LARGE.test(t)) && !DROPS.slice(0, Math.max(0, few - 1)).some((q) => q.test(t.replace(/\.$/, "")))),
    )
    .map((q) => q.t);
/** "60.6°C" and "60.6 °C" both as "60.6 °C". What stands between quotation marks is somebody's own words and is left as it is. */
export const degrees = (s: string) =>
  s.replace(/"[^"]*"|\u201c[^\u201d]*\u201d|(\d)[\s\u00a0]?°([CF])(?![\w])/g, (all, d?: string, c?: string) => (d ? `${d} °${c}` : all));

/** A size and no unit: thousands, millions, billions. A number typed another way beside them ("640K", "950") prints as it was typed. */
export const sized = (u?: string): boolean => /^(?:k|M|bn)$/.test(u ?? "");
export function unit(text: string, u?: string): string {
  if (!u) return text;
  if (/^£(?:m|k|bn)$/.test(u))
    return `${text.startsWith("\u2212") ? "\u2212" : ""}£${text
      .replace("\u2212", "")
      .replace("£", "")
      .replace(/(m|k|bn)$/, "")}${u.slice(1)}`;
  if (/^[£$€]$/.test(u)) return text.startsWith("\u2212") ? `\u2212${u}${text.slice(1)}` : u + text;
  // "£20 per m²" and "3% a week".
  if (/^[£$€%] /.test(u)) return `${unit(text, u[0])}${u.slice(1)}`;
  // "60%" and an angle's "45°" are written close up. A temperature takes its space, as every other unit does: "60 °C".
  if (/^(?:%|°$|(?:p|M|bn)$)/.test(u)) return text + u;
  if (u === "k") return `${text}K`;
  // "1 second", where the unit is a word.
  return `${text} ${text === "1" && /^[a-z]{3,}[^su]s$/.test(u) ? u.slice(0, -1) : u}`;
}

/** Under the graph, for a line whose name found no room beside it: "Safe limit 50 (the upright line)". */
export const lineIs = (name: string, line: "upright line" | "line across") => `${name.charAt(0).toUpperCase()}${name.slice(1)} (the ${line})`;
/** Whether a unit is said once, on the scale's name, and not again at every number: letters are ("ms", "°C"), and a sign (%, £, an angle's °) stays with each number. */
export const lettered = (u?: string): u is string => !!u && !/^[%£$€°kM]$|^bn$|^£/.test(u);
/** A unit in letters short enough to stand beside the numbers that matter most: "335 ms". The rest have it on their scale. */
export const brief = (u?: string): u is string => lettered(u) && u.length <= 7 && !/\s/.test(u);
/** "31 weeks" as "31", beside a scale that has said weeks. */
export const bared = (t: string, u?: string) => (u && t.length > u.length && t.endsWith(u) ? t.slice(0, -u.length).trimEnd() : t);
/** A scale's name without the sign that every number beside it has already: "Daylight factor, %" over 1.3% is "Daylight factor". "% of images correct" is a name and stays. */
export const unsigned = (t: string, u?: string) =>
  u && !lettered(u)
    ? t.replace(/\s*(?:,\s*(?:in\s+)?|\((?:in\s+)?)?(?:%|£(?:k|m|bn)?|\$|€|°)\)?$/, (all, at: number) =>
        at && /^[\s]*[,(]/.test(all) ? "" : at ? all : "",
      )
    : t;
/** The name of a scale without what the picture has made needless: a minus stands where the source had brackets, and "number" or "count" at its end is no unit. */
export const scaleName = (t: string) =>
  t
    .replace(/\s*\((?:(?:numbers|figures|values) in )?(?:brackets|parentheses) (?:mean|show|are|is|for|indicate)[^)]*\)/i, "")
    .replace(/(?<=\w)\s*(?:,\s*(?:number|count|counts|no\.)|\((?:number|count|counts|no\.)\))$/i, "")
    .trim();
/** A number as its source writes it, with a unit it doesn't have yet. A sign stands before the pound: "<£0.10". */
export function said(t: string, u?: string): string {
  const m = /^([<>~\u2264\u2265]\s?)(.+)$/.exec(t);
  return !u || t.includes(u) ? t : m && /^[£$€]/.test(u) ? m[1]! + unit(m[2]!, u) : unit(t, u);
}
const WORDS = [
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
  "twenty",
];
/** Whether a few words give a number already, in figures or written out: "Eight week target" gives 8. */
export function saysNumber(words: string, v: number, text = ""): boolean {
  const bare = text.replace(/[^\d.,]/g, "").replace(/^[.,]+|[.,]+$/g, ""),
    near = (n: number) => Math.abs(n - Math.abs(v)) < 1e-9 * Math.max(1, Math.abs(v));
  return (
    (!!bare && new RegExp(`(?<![\\d.,])${bare.replace(/\./g, "\\.")}(?![\\d]|[.,]\\d)`).test(words)) ||
    [...words.matchAll(/\d[\d,]*(?:\.\d+)?/g)].some((q) => near(Number(q[0].replace(/,/g, "")))) ||
    words
      .toLowerCase()
      .split(/[^a-z]+/)
      .some((w) => WORDS.includes(w) && near(WORDS.indexOf(w)))
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "June", "July", "Aug", "Sept", "Oct", "Nov", "Dec"];
export type DateShow = "year" | "quarter" | "month" | "day" | "moment" | "time";
/** The day times of day stand on where no date goes with them: 1 January 2000, and the day after it for a night that runs past midnight. */
export const NO_DAY = Date.UTC(2000, 0, 1) / 864e5;
/** How fine a date column is, read from its values, so a column of years never prints a day. Readings taken within one day show their time, and readings over several show the day with it. */
export function dateShow(v: readonly (number | null)[]): DateShow {
  let show: DateShow = "year";
  for (const d of v) {
    if (d === null) continue;
    if (Math.abs(d - Math.round(d)) > 1e-7) {
      let lo = d,
        hi = d;
      for (const t of v)
        if (t !== null) {
          if (t < lo) lo = t;
          if (t > hi) hi = t;
        }
      return Math.floor(lo + 1e-7) === Math.floor(hi + 1e-7) || (lo >= NO_DAY && hi <= NO_DAY + 2) ? "time" : "moment";
    }
    const t = new Date(Math.round(d) * 864e5);
    if (t.getUTCDate() !== 1) show = "day";
    else if (show !== "day" && t.getUTCMonth() % 3) show = "month";
    else if (show === "year" && t.getUTCMonth()) show = "quarter";
  }
  return show;
}
export const day = (d: number) => new Date(Math.round(d * 86400) * 1e3);
/** A day in the years 1 to 9999. Outside them a count of days is no date a file could have meant, and the calendar has no name for it. */
export const isDay = (d: number): boolean => d >= -719162 && d < 2932897;
export function date(d: number, show: DateShow): string {
  if (!isDay(d)) return "no value";
  const t = day(d),
    y = t.getUTCFullYear(),
    m = t.getUTCMonth();
  if (show === "year") return String(y);
  if (show === "quarter") return `${y} Q${Math.floor(m / 3) + 1}`;
  if (show === "month") return `${MONTHS[m]} ${y}`;
  if (show === "day") return `${t.getUTCDate()} ${MONTHS[m]} ${y}`;
  const two = (k: number) => String(k).padStart(2, "0"),
    clock = `${two(t.getUTCHours())}:${two(t.getUTCMinutes())}${t.getUTCSeconds() ? `:${two(t.getUTCSeconds())}` : ""}`;
  return show === "time" ? clock : `${date(d, "day")}, ${clock}`;
}
/** Where a slice of a column of dates is cut, as finely as the column is kept. A cut at midnight is said by its day, unless the column has times and no days. */
export const cutAt = (d: number, on: readonly (number | null)[]): string => {
  const show = dateShow(on);
  return date(d, (show === "time" || show === "moment") && d % 1 === 0 && !(d >= NO_DAY && d <= NO_DAY + 2) ? "day" : show);
};
export const month = (m: number) => MONTHS[m];

/** A date as finely as it was typed: "1902" and "March 2024" are not the first day of either. */
export function dated(col: PlotData["cols"][number], i: number): string {
  const said = col.say?.[i]?.trim() ?? "",
    show = dateShow(col.v ?? []),
    d = col.v![i]!;
  return show === "day" &&
    ((/^\d{4}$/.test(said) && said === date(d, "year")) ||
      (new RegExp(`^${MONTHS[day(d).getUTCMonth()]!.slice(0, 3)}[a-z]*\\.? \\d{4}$`, "i").test(said) && said.endsWith(date(d, "year"))))
    ? said
    : date(d, show);
}
/** One cell as the file wrote it. */
export function cell(col: PlotData["cols"][number], i: number, name?: string): string {
  if (col.levels) {
    const k = col.v?.[i];
    return k === null || k === undefined ? "no value" : col.levels[k].replace(/_+/g, " ");
  }
  if (col.text) return col.text[i] ?? "";
  const raw = col.v?.[i];
  if (raw === null || raw === undefined) return "no value";
  if (col.type === "date") return dated(col, i);
  if (asYears(col, col.v ?? [])) return String(raw);
  const text = unit(number(raw / 10 ** (col.dp ?? 0), col.dp ?? 0), col.unit);
  return col.type === "order" && name ? `${name} ${text}` : text;
}
export { minus };

const ODD: Record<string, string> = book({
  leaf: "leaves",
  loaf: "loaves",
  shelf: "shelves",
  half: "halves",
  knife: "knives",
  life: "lives",
  wife: "wives",
  calf: "calves",
  wolf: "wolves",
  man: "men",
  woman: "women",
  child: "children",
  person: "people",
  foot: "feet",
  tooth: "teeth",
  goose: "geese",
  mouse: "mice",
  sheep: "sheep",
  fish: "fish",
  species: "species",
  series: "series",
});
/** The plural of a word that doesn't just take an s, or nothing: "leaves", "women", "sheep". */
export const oddPlural = (w: string): string | undefined => {
  const last = /[a-z]+$/i.exec(w)?.[0] ?? "",
    o = ODD[last.toLowerCase()];
  return o ? w.slice(0, w.length - last.length) + o : undefined;
};
/** The same thing at two times, so an arrow from one to the other means something. */
export const twoTimes = (a: string, b: string) => {
  const T =
    /\b(?:before|after|first|last|start|end|then|now|earlier|later|old|new|pre|post|week|day|month|year|term|(?:19|20)\d\d|jan\w*|feb\w*|march|april|may|june|july|aug\w*|sept?\w*|oct\w*|nov\w*|dec\w*|spring|summer|autumn|winter)\b/i;
  return T.test(a) && T.test(b);
};
/** What a pressed mark says its number was worked out from. */
export const howOf = (c: { how?: string[] }, i: number): { text: string }[] => (c.how?.[i] ? [{ text: c.how[i]! }] : []);
