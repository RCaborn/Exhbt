/**
 * Everyday words for a direction, by what is measured. "Quieter" is fewer decibels, "sooner" is less time,
 * "softer" is less force. Each kind of quantity has its own words, so "warmer" is never read as a longer time.
 */
export type Kind = "time" | "cost" | "heat" | "force" | "sound" | "reach" | "light" | "wet" | "age" | "size";
type Word = readonly [Kind, RegExp, 1 | -1];
const WORDS: Word[] = [
  ["time", /\b(?:sooner|earlier|briefer|snappier|faster|quicker|(?<!less )quickly|less slowly|(?:sped|speeds?|speeded) up)\b/gi, -1],
  ["time", /\b(?:slower|(?<!less )slowly|less quickly|longer|later(?= than\b|$))\b/gi, 1],
  ["cost", /\b(?:cheaper|less expensive|thriftier|more affordable)\b/gi, -1],
  ["cost", /\b(?:dearer|pricier|costlier|more expensive|more costly)\b/gi, 1],
  ["heat", /\b(?:cooler|colder|chillier|cooled|chilled)\b/gi, -1],
  ["heat", /\b(?:warmer|hotter|warmed|heated up)\b/gi, 1],
  ["force", /\b(?:softer|easier|more easily|looser|gentler|weaker|slacker)\b/gi, -1],
  ["force", /\b(?:harder|stiffer|tighter|firmer|tougher|stronger)\b/gi, 1],
  ["sound", /\b(?:quieter|quietened|quietens|hushed|softer|less noisy|calmer)\b/gi, -1],
  ["sound", /\b(?:louder|noisier)\b/gi, 1],
  ["reach", /\b(?:nearer|closer|shorter|shallower|lower)\b/gi, -1],
  ["reach", /\b(?:further|farther|longer|deeper|higher|taller)\b/gi, 1],
  ["light", /\b(?:dimmer|darker|gloomier)\b/gi, -1],
  ["light", /\b(?:brighter|lighter)\b/gi, 1],
  ["wet", /\b(?:drier|dryer|dr(?:ied|ies) (?:out|up|off))\b/gi, -1],
  ["wet", /\b(?:wetter|damper|rainier|soggier|more humid)\b/gi, 1],
  ["age", /\b(?:younger|newer)\b/gi, -1],
  ["age", /\bolder\b/gi, 1],
  ["size", /\b(?:smaller|lighter|thinner|narrower|finer)\b/gi, -1],
  ["size", /\b(?:bigger|larger|heavier|thicker|wider|coarser)\b/gi, 1],
];
const UNIT: [Kind, RegExp][] = [
  ["time", /^(?:ms|s|secs?|seconds?|mins?|minutes?|h|hrs?|hours?|days?|weeks?|months?)$/i],
  ["cost", /^(?:[£$€]|p|pence|gbp|usd|eur|[£$€].*)$/i],
  ["heat", /^(?:°\s?[cf]|deg c|k)$/i],
  ["force", /^(?:k?n|k?pa|mpa|n\/mm²|kgf|psi)$/i],
  ["sound", /^db/i],
  ["reach", /^(?:mm|cm|m|km|miles?|ft|yards?)$/i],
  ["light", /^(?:lux|lx|lumens?|lm)$/i],
  ["size", /^(?:g|kg|t|mg|ml|l)$/i],
];
const NAME: [Kind, RegExp][] = [
  ["heat", /temp|warmth|\bheat\b/i],
  ["cost", /\b(?:cost|price|fare|rent|fee|bill|spend)/i],
  ["sound", /noise|loud|sound level|decibel/i],
  ["time", /\b(?:time|duration|wait|delay|minutes|seconds|hours|days|weeks)\b/i],
  ["wet", /\brain|humid|moisture|damp|\brh\b/i],
  ["light", /\bbright|\blight level|\blux\b/i],
  ["age", /\bage\b|\bold\b/i],
  ["force", /\b(?:force|firm|hardness|stiff|pull|push|grip|tension|torque)/i],
  ["reach", /\b(?:distance|depth|height|length|reach|range|throw|jump)\b/i],
  ["size", /\b(?:weight|mass|size|width|thick)/i],
];
/** What a column measures: by its unit first, then by a word in its name. */
export function kindOf(unit?: string, name = ""): Kind | null {
  const u = (unit ?? "").trim(),
    n = name.replace(/_/g, " ");
  // A depth of rain is wet before it is a length.
  if (/^(?:mm|cm)$/i.test(u) && /\brain/i.test(n)) return "wet";
  // Thickness, width and weight are how big a thing is, whatever they are measured in.
  if (/\b(?:thickness|width|girth|diameter)\b/i.test(n)) return "size";
  return UNIT.find(([, re]) => re.test(u))?.[0] ?? (u && u !== "points" && u !== "%" ? null : (NAME.find(([, re]) => re.test(n))?.[0] ?? null));
}
export type Way = { way: 1 | -1; at: number; word: string };
/** Words of direction that belong to this kind of quantity, in the order they are said. "Fell further" is about the fall, so it is left out. */
export function waysOf(s: string, kind: Kind | null): Way[] {
  if (!kind) return [];
  return WORDS.filter(([k]) => k === kind)
    .flatMap(([, re, way]) => [...s.matchAll(re)].map((q) => ({ way, at: q.index, word: q[0] })))
    .filter(
      (q) =>
        !(
          /^(?:further|farther|lower|higher)$/i.test(q.word) &&
          /\b(?:fell|fall|falls|rose|rises?|dropped|climbed|sank|went|grew|moved|down|up) $/i.test(s.slice(0, q.at))
        ),
    )
    .sort((a, b) => a.at - b.at);
}
