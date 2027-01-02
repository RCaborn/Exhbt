import { bare } from "./asked-plan";
/** What a name can't end in once a word is taken off it: "Compaction on". */
const HANGS = /(?:^|\s)(?:on|off|in|of|the|an?|with|without|to|from|by|for|at|and|or|no|not|per|under|over|than)$/i;
/**
 * "Pain neutral 10" and "Pain swear 10" of a "Pain rating out of 10" are "Neutral" and "Swear": a word that all the names have in front or at their end, and that the measure
 * says as well, tells none of them apart. A unit stays with its number, "about 4 \u00b0C". Null where nothing can go.
 */
export function unshared(names: readonly string[], measure: string): string[] | null {
  if (names.length < 2 || names.length > 8) return null;
  const said = new Set(bare(measure).split(" ")),
    w = names.map((n) => squash(n).split(" ")),
    least = Math.min(...w.map((l) => l.length)),
    all = (of: (l: string[]) => string): boolean => {
      const one = [...new Set(w.map((l) => bare(of(l))))];
      return one.length === 1 && one[0]!.length > 1 && said.has(one[0]!) && !isUnit(of(w[0]!));
    };
  let a = 0,
    b = 0;
  while (a < least - 1 && all((l) => l[a]!)) a++;
  while (a + b < least - 1 && all((l) => l[l.length - 1 - b]!)) b++;
  for (const [x, y] of [
    [a, b],
    [a, 0],
    [0, b],
  ] as const) {
    const cut = w.map((l) =>
      l
        .slice(x, l.length - y)
        .join(" ")
        .replace(/^\(([^()]*)\)$/, "$1"),
    );
    if (x + y && cut.every((q) => /\p{L}{3}/u.test(q) && !HANGS.test(q)) && new Set(cut.map(bare)).size === cut.length) return cut;
  }
  return null;
}
import { measured } from "./measure";
import { isUnit, squash, unitFactor } from "./num";

/** Units that people write out, each with the sign a file has for it. */
const LONG: Record<string, string> = {
  metre: "m",
  meter: "m",
  kilometre: "km",
  kilometer: "km",
  centimetre: "cm",
  centimeter: "cm",
  millimetre: "mm",
  millimeter: "mm",
  gram: "g",
  kilogram: "kg",
  milligram: "mg",
  litre: "l",
  liter: "l",
  millilitre: "ml",
  milliliter: "ml",
  second: "s",
  minute: "min",
  hour: "h",
  pound: "\u00a3",
  percentage: "%",
  percent: "%",
};
const SPANS: Record<string, number> = { day: 1, week: 7, month: 30.4, year: 365 },
  one = (w: string): string => w.toLowerCase().replace(/s$/, "");
/** How many of one unit the other is: 1 for the same, null where code can't hold the two against each other. */
export function against(a: string, b: string): number | null {
  const [x, y] = [SPANS[one(a)], SPANS[one(b)]];
  if (x && y) return x / y;
  const [p, q] = [a, b].map((u) => (LONG[one(u)] ?? u).split("/"));
  // "\u00b5g/L" against "mg/L": so much of one in so much of the other.
  if (p!.length === 2 && q!.length === 2) {
    const [up, down] = [unitFactor(p![0], q![0]), unitFactor(p![1], q![1])];
    return up === null || down === null ? null : up / down;
  }
  return unitFactor(p!.join("/"), q!.join("/"));
}
/** The unit of a column's heading: "distance (m)", or "days" by itself, which counts them. "Day" by itself is which day. */
export function unitOfHeading(heading?: string): string | undefined {
  const h = squash(heading ?? "");
  const { unit, tail } = measured(h);
  return unit ?? tail ?? (/^(?:days|weeks|months|years|hours|minutes|seconds)$/i.test(h) ? h.toLowerCase() : undefined);
}
/** How a name may say a unit in words of its own. */
const IN_WORDS: Record<string, RegExp> = {
  bpm: /\bbeats?\b/i,
  rpm: /\b(?:rev(?:olution)?s|turns)\b/i,
  wpm: /\bwords\b/i,
  mph: /\bmiles\b/i,
  dB: /\bdecibels?\b/i,
  ppm: /\bparts\b/i,
  ppb: /\bparts\b/i,
  kcal: /\bcalories\b/i,
  J: /\bjoules?\b/i,
  W: /\bwatts?\b/i,
  V: /\bvolts?\b/i,
  A: /\bamps?\b/i,
  N: /\bnewtons?\b/i,
  Pa: /\bpascals?\b/i,
  Hz: /\bhertz\b/i,
  // "Change in the rate, points" of two percentages is in points.
  "%": /%|\bper\s?cent|\bpoints?\b/i,
  "\u00a3": /[\u00a3]|\b(?:pounds?|pence|GBP)\b/i,
};
const inWords = (name: string, u: string): boolean =>
  (/\//.test(u) && /\bper\b|\ban?\s+(?:second|minute|hour|day|week|month|year|hectare|litre|metre|square)\b/i.test(name)) ||
  (/^\u00b0/.test(u) && /\bdegrees?\b|\bcelsius\b|\u00b0/i.test(name)) ||
  !!IN_WORDS[u]?.test(name);
/**
 * The name of a scale, with the unit its numbers are in. "Distance, km" over a column in metres would make every number a thousand times too large, and "Age" over
 * "7 days" and "28 days" leaves out what is counted. A unit that code can't hold against the file's own stays as the plan has it.
 */
export function inOwnUnit(name: string, own?: string): string {
  const u = squash(own ?? "");
  if (!u || !name || !(isUnit(u) || SPANS[one(u)] || LONG[one(u)]) || inWords(name, u)) return name;
  // The unit may stand anywhere: "Depth per minute, mm, for each surface".
  const parts = [...name.matchAll(/([,:;(]\s*)([^,:;()]+)/g)].map((q) => ({
    text: q[2]!.trim(),
    at: q.index + q[1]!.length,
    end: q.index + q[0].trimEnd().length,
  }));
  for (const q of parts) {
    // "Kg N/ha" is "kg/ha" and says of what.
    if (q.text.replace(/\s+\p{Lu}[\p{L}\d]{0,4}(?=\s*(?:\/|$))/gu, "") === u) return name;
    const n = isUnit(q.text) || SPANS[one(q.text)] || LONG[one(q.text)] ? against(q.text, u) : null;
    if (n === 1) return name;
    if (n !== null) return name.slice(0, q.at) + u + name.slice(q.end);
    if (isUnit(q.text)) return name;
  }
  if (new RegExp(`(?<![\\p{L}\\p{N}])${u.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u").test(name)) return name;
  // "Score, points" and "Contribution, tokens" say what is counted, in a word that is no unit.
  if (measured(name).tail && !SPANS[one(measured(name).tail!)] && !LONG[one(measured(name).tail!)]) return name;
  for (const w of name.match(/\p{L}{3,}/gu) ?? []) {
    const n = LONG[one(w)] || SPANS[one(w)] ? against(w, u) : null;
    if (n === null) continue;
    if (n === 1) return name;
    // "Weeks since sowing" of a column of days.
    const long = SPANS[one(u)] ? one(u) : Object.keys(LONG).find((k) => LONG[k] === u || LONG[k] === LONG[one(u)]),
      said = long && u !== "%" && u !== "\u00a3" ? `${long}${/s$/i.test(w) ? "s" : ""}` : u;
    return name.replace(w, /^\p{Lu}/u.test(w) ? said.charAt(0).toUpperCase() + said.slice(1) : said);
  }
  return `${name.replace(/[\s,;:]+$/, "")}, ${u}`;
}

/** The words of a name or of a column's heading, as they can be held against each other: "gdp_yoy" is gdp and yoy. */
const words = (t: string): string[] =>
  bare(t.replace(/_+/g, " "))
    .split(" ")
    .filter((w) => w.length > 1 && !/^(?:of|the|and|on|in|per|for|to|by|vs|an?)$/.test(w));
/** How many words of a heading a name says, a short one as the start of a long one too: "temp" in "temperature". */
export const says = (name: string, heading: string): number => {
  const own = words(name);
  return words(heading).filter((h) => own.some((w) => w === h || (h.length > 2 && w.startsWith(h)) || (w.length > 3 && h.startsWith(w)))).length;
};

const SIDE = "\\((across|along(?: the bottom)?|bottom|horizontal|x(?:[ -]axis)?|up|upright|vertical|y(?:[ -]axis)?)\\)",
  BOTH = new RegExp(`^(.{3,}?)\\s*${SIDE}\\s*[;,.]?\\s*(?:(?:and|against|versus|vs\\.?)\\s+)?(.{3,}?)\\s*${SIDE}`, "i"),
  ALONG = /^(?:across|along|bottom|horizontal|x)/i;
/**
 * What the two scales of a cloud are called. "Growth against unemployment" is the upright scale first, as people write it, but the columns that were asked for settle it:
 * where the words fit the columns the other way round, they change places. A scale never carries the other one's name.
 */
export function twoNames(measure: string, columns?: { up: string; along: string }): { up: string; along: string } | null {
  // "Minutes on a phone in bed (across); sleep score, higher is worse (up)" says it itself.
  const told = BOTH.exec(squash(measure));
  if (told && ALONG.test(told[2]!) !== ALONG.test(told[4]!)) {
    const [one, other] = [told[1]!, told[3]!].map((t) => {
      const s = squash(t).replace(/^the /i, "");
      return s.charAt(0).toUpperCase() + s.slice(1);
    });
    return ALONG.test(told[2]!) ? { along: one!, up: other! } : { up: one!, along: other! };
  }
  const [a, b] = measure.split(/\s+(?:against|versus|vs\.?|by)\s+/i).map((t) =>
    squash(t)
      .replace(/[,;]\s*(?:one|each)\b.*$/i, "")
      .replace(/[,;:]$/, "")
      .replace(/^the /i, ""),
  );
  if (!a || !b) return null;
  if (!columns) return { up: a, along: b };
  const as = says(a, columns.up) + says(b, columns.along),
    turned = says(b, columns.up) + says(a, columns.along);
  return turned > as ? { up: b, along: a } : { up: a, along: b };
}
/**
 * Which of a cloud's two scales a limit belongs to. Both of them hold values, so "values" alone doesn't say. Its name is held against each scale's own name, with
 * the words the measure puts beside that name: "Pooled effect" goes with "Effect (Hedges g)".
 */
export function limitSide(name: string, measure: string, up: string, along: string): "values" | "across" | null {
  const near = (own: string): string =>
      [own, ...measure.split(/\s+(?:and|against|versus|vs\.?|by)\s+/i).filter((t) => bare(t).includes(bare(own)))].join(" "),
    a = says(near(up), name),
    b = says(near(along), name);
  return a === b ? null : a > b ? "values" : "across";
}
/** Whether less is more on a scale, so that its smallest number stands at the top: a star's magnitude, or a scale that the write-up says it drew that way. */
export const runsDown = (measure: string, text: string): boolean =>
  (/\bmag(?:nitude)?s?\b/i.test(measure) && /\b(?:bright|faint|dim|star|variable)/i.test(measure) && !/quake|richter/i.test(measure)) ||
  /\b(?:axis|scale)\b[^.\n]{0,40}\b(?:inverted|upside down|flipped|turned over|runs? down(?:wards)?)\b|\b(?:inverted|flipped) (?:the )?(?:y|upright|vertical)[ -]?axis\b|\binvert_yaxis\b/i.test(
    text,
  );

/**
 * 20 Hz to 200 kHz: over a thousandfold, with half of the places or more in the first twentieth of a plain scale, where nobody could tell them apart. Where the plan asks for
 * such a scale, a hundredfold and a third of them are enough.
 */
export function crammed(steps: readonly number[], wanted = false): boolean {
  const l = [...new Set(steps)].sort((a, b) => a - b),
    [lo, hi] = [l[0] ?? 0, l.at(-1) ?? 0];
  return l.length > 5 && lo > 0 && hi / lo >= (wanted ? 100 : 1000) && l.filter((v) => v <= hi / 20).length * (wanted ? 3 : 2) >= l.length;
}
/** Steps that each multiply the last by about the same number, such as octaves or a dilution series: at least five of them. To scale, the first few would stand on each other. */
export function multiplying(steps: readonly number[]): boolean {
  const at = [...new Set(steps)].sort((a, b) => a - b),
    by = at.slice(1).map((v, i) => v / at[i]!);
  return at.length >= 5 && at[0]! > 0 && Math.min(...by) >= 1.4 && Math.max(...by) <= Math.min(...by) * 1.12;
}
/** Readings that jump back and forth so often that a line through them is a solid block: hundreds of them, most a turn, and each jump a good part of the whole height. */
export function noLine(at: readonly number[], v: readonly (number | null)[], log: boolean): boolean {
  const l = at
    .map((x, i) => ({ x, v: v[i] ?? null }))
    .filter((q): q is { x: number; v: number } => q.v !== null)
    .sort((a, b) => a.x - b.x)
    .map((q) => (log ? Math.log(q.v) : q.v));
  if (l.length < 400) return false;
  const span = Math.max(...l) - Math.min(...l),
    jumps = l.slice(1).map((q, i) => q - l[i]!),
    turns = jumps.slice(1).filter((q, i) => q * jumps[i]! < 0).length,
    mid = [...jumps.map(Math.abs)].sort((a, b) => a - b)[Math.floor(jumps.length / 2)]!;
  return turns > jumps.length * 0.5 && mid > span * 0.03;
}
/** "Nitrogen applied, kg N/ha (no unit beyond this)": what a person was told to say, and no reader needs. */
export const unsaid = (t: string): string =>
  squash(
    t
      .replace(/\s*\(\s*(?:no|without an?y?) (?:other |further |extra )?units?\b[^)]*\)/gi, "")
      .replace(/,\s*(?:no|without an?y?) (?:other |further |extra )?units?\b(?=\s*(?:[),;]|$))/gi, ""),
  );
