import { marksOf, names, shapeOf, share, stepValues } from "@/components/graphs/draw/asked/marks";
import type { Graph } from "@/components/graphs/draw/scene";
import { number } from "@/components/graphs/draw/text";
import { unitsAgree } from "./forms/kit";
import { measured } from "./measure";

/** How far a title reaches: over every row of the picture, or along the whole of its scale. */

const MOST = /\b(?:most|(?:the|a) majority)\b/i,
  // "At all three sites", "on every plot", "in each of the four classes": every row of the picture, with its number where it has one.
  EVERYWHERE =
    /\b(?:at|on|in|across|for|by|among)\s+(?:all|every|each)(?:\s+(?:one\s+)?of)?(?:\s+(?:the|its|our|my))?(?:\s+(\d+|two|three|four|five|six|seven|eight|nine|ten))?\s+\p{L}+/iu,
  NOT = /\b(?:not|nearly|almost|but|except|apart from|bar)\b|n['\u2019]t\b/i,
  COUNT = ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** "Most trees leaned south on all three plots", where one of the three has 47%. */
function mostDenied(g: Graph, title: string): string | null {
  const every = EVERYWHERE.exec(title),
    rows = names(g);
  if (shapeOf(g) !== "shares" || rows.length < 2 || !every || !MOST.test(title) || NOT.test(title)) return null;
  if (every[1] && every[1] !== String(rows.length) && every[1].toLowerCase() !== COUNT[rows.length]) return null;
  const under = marksOf(g).find((m) => (share(g, m) ?? 100) < 50);
  return under ? `The title says "most" of every one of them, and ${rows[under.row]} has ${number(share(g, under)!, 0)}%` : null;
}

const LENGTH = /^(?:nm|[\u00b5\u03bc]m|mm|cm|m|km|in|ft|yd|mi|miles?)$/;
/** From the first place of a line to its last, where the scale is a distance: 5 m of a line from 0.5 to 5.5 m. Weeks 1 to 12 are twelve weeks, so a time isn't counted so. */
export function spanOf(g: Graph): { from: number; to: number; unit: string } | null {
  const unit = measured(g.name("at")).unit ?? "",
    at = shapeOf(g) === "lines" && g.col("at")?.type === "number" ? stepValues(g) : [];
  return LENGTH.test(unit) && at.length > 1 ? { from: at[0]!, to: at.at(-1)!, unit } : null;
}
/** "Fell across 5.5 metres" of a line that begins at the first half metre. "At 5.5 m" and "5.5 m from the window" say where, and not how far. */
function spanDenied(g: Graph, title: string): string | null {
  const span = spanOf(g);
  if (!span || !span.from) return null;
  for (const m of title.matchAll(
    /\b(?:across|over|in|within)\s+(?:the\s+)?(\d+(?:\.\d+)?)[\s-]*(\p{L}+)(?!\p{L})(?!\s+(?:from|of|away|above|below|deep|down|up|out|in(?:to)?|along)\b)/giu,
  )) {
    const n = Number(m[1]);
    if (unitsAgree(m[2]!, span.unit) && n === span.to && n !== span.to - span.from)
      return `The title says ${m[0]}, and the line runs from ${span.from} ${span.unit} to ${span.to} ${span.unit}`;
  }
  return null;
}
export const reachDenied = (g: Graph, title: string): string | null => mostDenied(g, title) ?? spanDenied(g, title);
