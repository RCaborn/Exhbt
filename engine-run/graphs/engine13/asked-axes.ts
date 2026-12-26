import { bare } from "./asked-plan";
import { squash } from "./num";

/** The words of a name or of a column's heading, as they can be held against each other: "gdp_yoy" is gdp and yoy. */
const words = (t: string): string[] =>
  bare(t.replace(/_+/g, " "))
    .split(" ")
    .filter((w) => w.length > 1 && !/^(?:of|the|and|on|in|per|for|to|by|vs|an?)$/.test(w));
/** How many words of a heading a name says, a short one as the start of a long one too: "temp" in "temperature". */
const says = (name: string, heading: string): number => {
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
