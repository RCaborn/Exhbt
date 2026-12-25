import type { Col, Table } from "../table";
import { has, kept } from "./kit";
import type { Material } from "./types";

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
export function thingsIn(t: Table, line: Col, m?: Material): boolean {
  if (line.type === "date" || /\bfreq/i.test(words(line))) return false;
  if (RESULT.test(words(line))) return true;
  if (m && countedAs(kept(t).length, m)) return true;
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

const LIVING =
    "people|persons|men|women|adults|children|students|pupils|patients|volunteers|participants|respondents|players|runners|riders|cyclists|swimmers|athletes|drivers|staff|workers|nurses|teachers|members|customers|visitors|babies|plants|trees|seedlings|saplings|flowers|shrubs|crops|animals|dogs|cats|cows|sheep|horses|hens|birds|fish|insects|snails|mice|rats|firms|companies|shops|stores|cafes|restaurants|pubs|schools|hospitals|charities|clubs|teams|houses|homes|flats|households|cars|films|books|songs|recipes",
  TENS = ["", "ten", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
/** The write-up counts as many people, plants or firms as the file has rows: "I asked 30 club members" over thirty rows. Each row is one of them. */
export function countedAs(n: number, m: Material): boolean {
  if (n < 6) return false;
  const w = n % 10 === 0 && n < 100 ? `|${TENS[n / 10]}` : "";
  return new RegExp(
    `(?<![\\d.,])(?:${n}${w})(?: (?!(?:and|or|of|in|on|by|from|minutes?|days?|weeks?|months?|times?|readings?|laps?)\\b)[a-z][a-z-]*){0,3}? (?:${LIVING})\\b`,
    "i",
  ).test(m.text);
}
