import { parseDay, squash } from "../num";
import type { Col } from "../table";

/**
 * When something happened, in every way a file writes it, kept as a year and the part of it that had gone: "1915", "c. 1450", "44 BC", "late 14th century",
 * "March 1918", "4 May 1851". It stands apart from the forms so that the reading of a file can use it too.
 */

/** How finely a date is known. */
export const GRAINS = ["year", "about", "decade", "century", "month", "day"] as const;
export type Grain = (typeof GRAINS)[number];
/** A moment as a year and the part of it that had gone: 1915, 1851.337. 44 BC is -43, since there was no year nought, so that a gap over the turn is right. */
export type When = { t: number; grain: Grain };

export const leap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0,
  BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334],
  long = (y: number): number => (leap(y) ? 366 : 365),
  into = (y: number, m: number, d: number): number => y + (BEFORE[m]! + (m > 1 && leap(y) ? 1 : 0) + d - 1) / long(y);
const MONTHS = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec",
  monthOf = (s: string): number => MONTHS.split("|").indexOf(s.slice(0, 3).toLowerCase()),
  PART: Record<string, number> = { early: 0.17, mid: 0.5, middle: 0.5, late: 0.83 };
export const ABOUT = /^(?:c|ca|circa|about|around|approx(?:imately|\.)?|~|probably)\.?\s*(?=\d|ad\b|the\b)/i,
  ERA = /\b(?:b\.?c\.?(?:e\.?)?|a\.?d\.?|c\.?e\.?)(?![a-z])/i;
/** "1915", "c. 1450", "44 BC", "AD 43", "the 1960s", "late 14th century", "March 1918", "4 May 1851", "1851-05-04". `era` lets a bare "43" be a year, where the column says elsewhere that it counts from AD 1. */
export function whenIn(raw: string, era = false): When | null {
  let s = squash(raw)
    .replace(/[\u2212\u2013](?=\d)/, "-")
    .replace(/\.$/, (d) => (/[A-Za-z]\.[A-Za-z]\.$/.test(raw.trim()) ? d : ""));
  if (!s) return null;
  const about = ABOUT.test(s) || /\d\s?\?$/.test(s);
  s = s
    .replace(ABOUT, "")
    .replace(/\s?\?$/, "")
    .replace(/^the\s/i, "");
  let m: RegExpExecArray | null;
  if (
    (m =
      /^(?:(early|mid|middle|late)[\s-]+)?(\d{1,2})(?:st|nd|rd|th)[\s-]?(?:century|cent\.?|c\.?)(?:\s*(b\.?c\.?(?:e\.?)?|a\.?d\.?|c\.?e\.?))?$/i.exec(
        s,
      ))
  ) {
    const n = Number(m[2]),
      part = PART[(m[1] ?? "mid").toLowerCase()]!;
    return n < 1 || n > 21 ? null : { t: /^b/i.test(m[3] ?? "") ? 1 - n * 100 + 100 * part : (n - 1) * 100 + 1 + 99 * part, grain: "century" };
  }
  if ((m = /^(?:(early|mid|middle|late)[\s-]+)?(\d{3}0)'?s$/i.exec(s)))
    return { t: Number(m[2]) + 10 * PART[(m[1] ?? "mid").toLowerCase()]!, grain: "decade" };
  if ((m = /^(?:a\.?d\.?|c\.?e\.?)\s*(\d{1,4})$/i.exec(s))) return { t: Number(m[1]), grain: about ? "about" : "year" };
  if ((m = /^(-?)(\d{1,5})\s*(b\.?c\.?(?:e\.?)?|a\.?d\.?|c\.?e\.?)?$/i.exec(s))) {
    const n = Number(m[2]),
      bc = !!m[1] || /^b/i.test(m[3] ?? "");
    return n < 1 || (!m[3] && !era && (m[1] ? n < 10 : n < 1000 || n > 2100)) || (!bc && n > 2100)
      ? null
      : { t: bc ? 1 - n : n, grain: about ? "about" : "year" };
  }
  if ((m = new RegExp(`^(${MONTHS})[a-z]*\\.?,?\\s+(-?\\d{3,4})$`, "i").exec(s)))
    return { t: into(Number(m[2]), monthOf(m[1]!), 15), grain: "month" };
  if ((m = /^(\d{4})[-/](0[1-9]|1[0-2])$/.exec(s))) return { t: into(Number(m[1]), Number(m[2]) - 1, 15), grain: "month" };
  if ((m = new RegExp(`^(?:[a-z]+day,?\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTHS})[a-z]*\\.?,?\\s+(\\d{3,4})$`, "i").exec(s)))
    return { t: into(Number(m[3]), monthOf(m[2]!), Number(m[1])), grain: "day" };
  if ((m = new RegExp(`^(${MONTHS})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{3,4})$`, "i").exec(s)))
    return { t: into(Number(m[3]), monthOf(m[1]!), Number(m[2])), grain: "day" };
  const d = parseDay(s);
  return d ? { t: ofDay(d.d), grain: d.grain === "year" ? "year" : d.grain === "month" ? "month" : "day" } : null;
}
const ofDay = (d: number): number => {
  const x = new Date(Math.floor(d) * 864e5);
  return into(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate());
};

/** Whether a table without a number in it holds dates a machine can't sort, "c. 1450" or "late 12th century", beside what happened on them. */
export function holdsMoments(cols: readonly Pick<Col, "raw">[]): boolean {
  return (
    cols.length > 1 &&
    cols.some((c) => {
      const v = c.raw.filter((r) => r.trim());
      return v.length > 3 && v.filter((r) => whenIn(r, ERA.test(v.join(" "))) !== null).length >= v.length * 0.8;
    })
  );
}
