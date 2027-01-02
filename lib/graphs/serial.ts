import { onlyNames } from "./forms/one-mark";
import { plainName } from "./num";
import { stepNo } from "./derive";
import { has, type Col, type Table } from "./table";
import type { Offer } from "./forms/types";

const THING =
  "(?:test|sample|site|plot|station|house|household|home|participant|respondent|student|pupil|patient|person|subject|player|user|customer|order|invoice|receipt|ticket|booking|record|entry|row|item|case|specimen|bin|property|building|store|shop|animal|bird|plant|tree|nest|quadrat|well|image|photo|file|survey|response|observation|event|visitor|volunteer|respondent|device|sensor|machine|part|batch|lot|run)";
const NUMBERED = new RegExp(
  `^(?:${THING}[\\s_-]*(?:id|no|nr|num|number|code|ref|reference|#)s?|(?:id|uid|uuid|ref|reference|record|index|row|serial)(?:[\\s_-]*(?:no|nr|num|number|id))?|.*[\\s_-]id|.*[a-z]ID)$`,
  "i",
);

/** A number that only names its row: "Test ID", "Site no.", "Order number". It counts nothing and measures nothing. */
export function namesRow(t: Table, c: Col): boolean {
  if (!c.num || c.work || c.unit) return false;
  const n = plainName(c.name).trim().replace(/\.$/, ""),
    raw = c.name.trim().replace(/\.$/, "");
  return c.dp === 0 && (NUMBERED.test(n) || NUMBERED.test(raw)) && !!t;
}
/** "Week" beside the date it was worked out from, or a round that comes back for every player: where a reading stands, and never how much of anything there was. */
export function placesRow(t: Table, c: Col): boolean {
  if (c.rank) return true;
  if (!c.num || c.work || c.unit) return false;
  if (stepNo(c, t.n)) return true;
  if (
    c.dp ||
    !/^(?:week|wk|day|month|year|visit|round|session|trial|period|block|wave|term|quarter|lap)(?:[\s_-]*(?:no|nr|num|number|#))?$/i.test(
      plainName(c.name).trim().replace(/\.$/, ""),
    )
  )
    return false;
  // It goes up with the date all the way along: the same thing told twice.
  return t.cols.some((d) => {
    if (d.type !== "date" || !d.num) return false;
    let last = -Infinity,
      n = 0;
    const rows = [...Array(t.n).keys()].filter((i) => t.keep[i] && has(c, i) && has(d, i)).sort((a, b) => d.num![a]! - d.num![b]!);
    for (const i of rows) {
      const v = c.num![i]!;
      if (v < last) return false;
      last = v;
      n++;
    }
    return n >= 4;
  });
}
const MEASURE = /^(?:y\d*|value\d*|v\d*|mid|est|now|was|size|n)$/,
  ALONG = /^(?:x|time)$/;
/** 1, 2, 3 down every row of the file, under "plank" or "diver": which one it is, whatever the heading says. */
function numbersRows(t: Table, c: Col): boolean {
  if (!c.num || c.work || c.unit || c.dp || c.made || t.n < 8) return false;
  const first = c.num[0]!;
  return (first === 0 || first === 1) && c.raw.length === t.n && c.raw.every((_, i) => c.num![i] === first + i);
}
/** An offer that would draw such a number as though it had been measured, or run a line along the numbers of its rows. */
export function ofSerial(t: Table, o: Offer): boolean {
  const parts = Object.entries(o.parts),
    col = (n: string) => t.cols.find((c) => c.name === n);
  return parts.some(([k, n]) => {
    const c = typeof n === "string" ? col(n) : undefined;
    return !!c && (MEASURE.test(k) ? namesRow(t, c) || numbersRows(t, c) || placesRow(t, c) || onlyNames(t, c) : ALONG.test(k) && namesRow(t, c));
  });
}
