import type { Col, Table } from "../table";
import { has, kept } from "./kit";

/**
 * Whether the rows of a table are things put in order, runners by the time they took or plants by how tall they grew, and no one thing followed along a line.
 * A line drawn through them from row to row would join people who have nothing to do with each other.
 */
const words = (c: Col): string => `${c.name.replace(/_/g, " ")} ${c.say ?? ""}`,
  /** What came out for each row: how long it took, or how tall it was. */
  RESULT =
    /\bdistance (?:run|walked|covered|travelled|cycled)\b|\b(?:weekly|daily) (?:distance|km|miles)\b|\b(?:finish(?:ing)?|completion|waiting|response|delivery|journey|average|mean|best) (?:time|minutes|hours|days|distance)\b|\btime (?:taken|spent|to )|\b(?:minutes|hours|days) (?:taken|spent|to )|\b(?!(?:water|tide|tidal|cliff|shore|mast|tower|sensor|probe|core|soil|ground|geopotential|station|the|above|sample|sampling|mean|slope|bed|wall|balloon|rocket|drone|flight|glider|platform|river|bank)\b)[a-z]{3,} (?:height|elevation)\b/i,
  STOP =
    /\b(?:station|site|stop|stage|visit|sample|reading|quadrat|point|level|layer|bed|unit|step|day|date|month|week|year|season|phase|period|time|event|note|remark|comment|weather|location|place|run|cast)s?\b/i,
  CLOCK = /^\s*\d{1,2}[:.]\d\d(?::\d\d)?\s*$/;
export function thingsIn(t: Table, line: Col): boolean {
  if (line.type === "date" || /\bfreq/i.test(words(line))) return false;
  if (RESULT.test(words(line))) return true;
  // Where a thing stands is a line of its own, whatever is at each place: genes along a chromosome, wells down a slope.
  if (/\b(?:position|distance|chainage|depth|height|altitude|elevation|along|from)\b/i.test(words(line))) return false;
  const rows = kept(t);
  // A name of its own for every row, a person's, a plant's or a firm's. "Station A, B, C" is how far along the line it is.
  return (
    rows.length > 5 &&
    t.cols.some(
      (c, k) =>
        k < 3 &&
        c !== line &&
        !c.made &&
        !c.num &&
        (c.type === "group" || c.type === "label" || c.type === "other") &&
        !STOP.test(words(c)) &&
        new Set(rows.map((i) => c.raw[i])).size === rows.length &&
        rows.every((i) => has(c, i) && !CLOCK.test(c.raw[i]!) && c.raw[i]!.length < 40),
    )
  );
}
