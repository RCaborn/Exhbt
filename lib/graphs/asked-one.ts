import { type AskedPlan, bare } from "./asked-plan";
import type { Numbers } from "./asked-numbers";
import { akin } from "./forms/asked";
import { low } from "./forms/kit";
import { isUnit, squash } from "./num";
import type { Paper } from "./paper";

/** Words for what is worked out, set or read off. None of them is a thing that a mark could be one of. */
const NO_THING =
  /^(?:mean|average|median|limit|target|rate|count|total|sum|score|number|value|amount|level|percentage|per ?cent|share|ratio|estimate|measure|series|curve|data|people|men|women|children|feature|distance|length|depth|height|width|weight|time|temperature|frequency|position|concentration|angle|size|age|price|cost)$/i;
/** Words for several things together, which can have an average of their own. */
const HOLDS =
  /(?:^|[\s-])(?:group|band|class|division|category|type|kind|condition|setting|method|treatment|level|team|cohort|club|scene|recipe|product|brand|species|country|school)$/i;
const COUNTED = /\b(?:counts?|counted|numbers? of|how many|total|tally)\b/i,
  esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const AVERAGED = /\b(?:averages?|averaged|means?|medians?)\b/i;
/** Steps that a dot can be one of. Nobody says "one temperature" or "one position on chromosome". */
const STEPS =
  /^(?:(?:calendar|financial|school|tax) )?(?:year|quarter|month|week|day|hour|minute|term|season|decade|round|lesson|session|visit|sprint|scene|chapter|stage|station|floor|age group|year group)$/i;
/** The plan's word for one mark, where it reads well after "one": "mug", "starting point". Empty for "cups a month", "N rate", "group mean" and "2 cm sample". */
export function oneThing(said: string): string {
  const noun = squash(said).replace(/^(?:(?:one|an?|each|every)\s+)+(?=\S)/i, ""),
    // "Deflection along the beam" is a deflection.
    head =
      noun
        .split(/\s+(?:a|an|per|of|in|at|on|along|for|from|by|with|to)\s+/i)[0]!
        .split(/[\s-]+/)
        .at(-1) ?? "";
  if (!head || /[\d,;:()/%]/.test(noun) || noun.split(" ").length > 4 || NO_THING.test(head) || (isUnit(head) && head.length < 4)) return "";
  // A word for several: "brides", "lines". "Class", "bus" and "analysis" are one.
  return /[^sui]s$/i.test(head) ? "" : noun;
}

/** A heading says "sku" where the write-up only ever writes "SKU": then so does the picture. */
export const inItsCapitals = (one: string, text: string): string =>
  one.replace(/(?<![\p{L}\d])\p{Ll}{2,6}(?![\p{L}\d])/gu, (w) => {
    const said = text.match(new RegExp(`(?<![\\p{L}\\d])${w}s?(?![\\p{L}\\d])`, "giu")) ?? [];
    return said.length && said.every((q) => q.startsWith(w.toUpperCase())) ? w.toUpperCase() : w;
  });

/** What a scale is of: "Time into the ride" is a time, and "Weeks since planting" are weeks. */
const ofWhat = (at: string): string =>
  at
    .split(/[,(]/)[0]!
    .split(/\s+(?:a|an|per|of|in|into|at|on|along|for|from|by|with|to|since|after|before|until|during|under|over|through|across|between)\s+/i)[0]!;
/**
 * What one mark of a picture is, as far as it can be shown: the word for it, and whether that word is for the dots on a line. No word at all where the plan's own
 * is for something else, such as the theft in a count of thefts for each month.
 */
export function markOf(p: AskedPlan, n: Numbers, at: string, paper: Paper): { row: string; each?: "dot" } {
  const one = oneThing(p.oneIs),
    worked = !!p.file.table && !["", "each"].includes(p.file.how) && !p.rows.length,
    several = n.names.length > 1,
    // What the lines or the rows are called by: the column that splits them, their own names, or the heading they stand under in a table.
    named =
      (!!p.file.table && [p.file.by, ...(p.kind === "lines" ? [] : [p.file.x])].some((c) => c && akin(one, c))) ||
      (several && n.names.every((q) => akin(one, q))) ||
      paper.grids.some((g) =>
        g.cells
          .slice(0, 4)
          .some((top, i) =>
            top.some(
              (h, c) =>
                h.split(" ").length < 5 &&
                akin(one, h) &&
                !n.names.some((q) => bare(q) === bare(h)) &&
                g.cells.slice(i + 1).filter((r) => n.names.some((q) => bare(q) === bare(r[c] ?? ""))).length >= Math.min(2, n.names.length),
            ),
          ),
      );
  // "Monthly footfall, one line per town": the measure has said it, in the line under this one.
  if (!one || (p.kind !== "cloud" && /\bone (?:line|row|dot|point|mark) (?:per|for each|for every)\b/i.test(p.measure))) return { row: "" };
  // "Test cases, count": a dot is a number of them. "Staff agreeing with each statement" is one statement a dot.
  if (
    p.kind !== "lines" &&
    COUNTED.test(p.measure) &&
    !named &&
    new RegExp(
      `(?<!\\b(?:each|per|every|by|one|a|an)\\s)(?<![\\p{L}\\d])${esc(bare(one)).replace(/ /g, "[\\s-]+")}(?:e?s)?(?![\\p{L}\\d])`,
      "iu",
    ).test(p.measure)
  )
    return { row: "" };
  // "Averages over the grid": a dot is an average of the zones, and no zone.
  if (p.kind !== "lines" && p.rows.length && AVERAGED.test(p.measure) && !named && !HOLDS.test(one)) return { row: "" };
  if (p.kind !== "lines") return { row: !worked || named ? one : "" };
  if (several && named) return { row: one };
  // Beside a scale of months each dot is one month, and a file drawn row by row has one reading for each dot.
  if (akin(one, ofWhat(at)) || (!worked && /\breading$/i.test(one))) return { row: one, each: "dot" };
  // "Patient", where patients are what is counted, is neither the line nor the dot.
  const place = oneThing(low(at.split(/[,(]/)[0]!));
  return STEPS.test(place) && !several ? { row: place.toLowerCase(), each: "dot" } : { row: "" };
}
