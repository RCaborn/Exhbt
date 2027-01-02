/**
 * What a printed label says: a number with its unit, or a date.
 */

/** The dashes printed for a minus sign. */
export const MINUS = /[−–‒]/g;
export function parseNumber(str: string): { v: number; unit: string; mult?: number } | null {
  let s = str.replace(MINUS, "-").replace(/ | /g, " ").trim(),
    neg = 1,
    mult = 1,
    unit = "";
  let m: RegExpMatchArray | null = s.match(/^([-+]?)\s*(?:([\d.]+)\s*[×x·*]\s*)?10\^([-+]?\d+)$/);
  if (m) return { v: (m[1] === "-" ? -1 : 1) * (m[2] ? +m[2] : 1) * 10 ** +m[3], unit: "" };
  m = s.match(/^([-+]?)\s*([£$€¥])\s*([-+]?)(.+)$/);
  if (m) {
    unit = m[2];
    if (m[1] === "-" || m[3] === "-") neg = -1;
    s = m[4].trim();
  }
  if (/^[-+]?(\d+\.?\d*|\.\d+)[eE][-+]?\d+$/.test(s)) return { v: neg * Number(s), unit };
  m = s.match(/^([-+]?)([\d.,  ]*\d)\s*([%‰°]|°?[CF]|[kKMBT]|bn|[a-zA-Zµ]{1,3})?$/);
  if (!m) return null;
  if (m[1] === "-") neg = -neg;
  let d = m[2].trim();
  const tail = m[3] ?? "";
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(d) && !/^0,/.test(d)) d = d.replace(/,/g, "");
  else if (/^\d{1,3}( \d{3})+(\.\d+)?$/.test(d)) d = d.replace(/ /g, "");
  else if (/^\d+,\d+$/.test(d)) d = d.replace(",", ".");
  if (!/^(\d+\.?\d*|\.\d+)$/.test(d)) return null;
  if (tail === "k" || tail === "K") mult = 1e3;
  else if (tail === "M") mult = 1e6;
  else if (tail === "B" || tail === "bn") mult = 1e9;
  else if (tail === "T") mult = 1e12;
  else if (tail) unit += tail;
  return { v: neg * Number(d) * mult, unit, mult };
}
const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const mon = (s: string) => {
  const k = s.slice(0, 3).toLowerCase(),
    full = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  const i = MON.indexOf(k);
  return i >= 0 && (s.length === 3 || full[i].startsWith(s.toLowerCase()) || s.toLowerCase() === "sept") ? i : -1;
};
const yr = (s: string) => (s.length === 2 ? (+s < 70 ? 2000 + +s : 1900 + +s) : +s);
export type DateRead = { d: number; mo: number; day: boolean };
/** All the ways a label can be read as a date: [{d: days since 1970, mo: months since 1970, day: has a day}] keyed by format. */
export function parseDate(str: string): Record<string, DateRead> {
  const s = str.trim(),
    out: Record<string, DateRead> = {};
  let m: RegExpMatchArray | null;
  const put = (k: string, y: number, mo: number, d?: number) => {
    if (mo >= 0 && mo < 12 && (d ?? 1) >= 1 && (d ?? 1) <= 31) {
      const D = new Date(Date.UTC(y, mo, d ?? 1));
      if (D.getUTCMonth() === mo) out[k] = { d: D.getTime() / 864e5, mo: (y - 1970) * 12 + mo + ((d ?? 1) - 1) / 31, day: d != null };
    }
  };
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})$/))) put("ym", +m[1], +m[2] - 1);
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) put("ymd", +m[1], +m[2] - 1, +m[3]);
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/))) {
    put("dmy", yr(m[3]), +m[2] - 1, +m[1]);
    put("mdy", yr(m[3]), +m[1] - 1, +m[2]);
  }
  if ((m = s.match(/^([A-Za-z]{3,9})\.?[-\s']+(\d{4}|\d{2})$/))) put("My", yr(m[2]), mon(m[1]));
  if ((m = s.match(/^(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s,]+(\d{4}|\d{2})$/))) put("dMy", yr(m[3]), mon(m[2]), +m[1]);
  if ((m = s.match(/^([A-Za-z]{3,9})\s(\d{1,2}),?\s(\d{4})$/))) put("Mdy", +m[3], mon(m[1]), +m[2]);
  return out;
}
