import type { Col, Table } from "../table";
import { has, kept } from "./kit";
import { turnOf } from "./curve/turns";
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
/**
 * A scale somebody laid out before they measured: every week, every 40 mg, or 1, 2, 4 and 8 hours. "I measured 12 plants every week for 12 weeks" has twelve rows and
 * twelve plants, and its rows are the weeks. How old thirty people are, or how far they ran, comes in no such steps.
 */
function laid(t: Table, line: Col): boolean {
  if (!line.num || AGE.test(words(line)) || !(turnOf(line) || SCALE.test(words(line)))) return false;
  const v = kept(t).flatMap((i) => (has(line, i) ? [line.num![i]!] : [])),
    way = Math.sign(v[1]! - v[0]!),
    gaps = v.slice(1).map((q, k) => (q - v[k]!) * way);
  if (v.length < 6 || !way || gaps.some((g) => g <= 0)) return false;
  const most = Math.max(...gaps.map((g) => gaps.filter((h) => Math.abs(h - g) < 1e-9 + Math.abs(g) * 1e-6).length));
  const up = way > 0 ? v : [...v].reverse();
  // Even steps for the most part, or steps that grow with the scale: 1, 2, 4, 8 and 24 hours.
  return most >= gaps.length * 0.6 || up.slice(2).every((q, k) => q / up[k + 1]! >= 1.4);
}
const AGE = /\bage\b/i,
  SCALE =
    /\b(?:time|elapsed|seconds?|minutes?|days?|weeks?|months?|years?|dose|concentration|temperature|frequency|wavelength|voltage|current|pressure)\b/i;
export function thingsIn(t: Table, line: Col, m?: Material): boolean {
  if (line.type === "date" || /\bfreq/i.test(words(line))) return false;
  if (RESULT.test(words(line))) return true;
  if (m && !laid(t, line) && countedAs(kept(t).length, m)) return true;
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
