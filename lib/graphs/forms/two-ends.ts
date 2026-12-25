import { isGap, squash } from "../num";
import type { Col } from "../table";

/** How a file says where a thing starts and where it ends: in two columns, or both in one cell ("1702\u20131714", "07:00-15:00"). */
export const START =
    /\b(?:start(?:ed|s|ing)?|begins?|beg[au]n|from|opened|opens|opening|planted|sown|sowing|arriv\w*|admitted|admission|onset|launch\w*|built|crowned|accession|acceded|took office|check[\s-]?in|commenc\w*)\b(?:\s(?:date|time|on|year))?/i,
  END =
    /\b(?:finish(?:ed|es)?|end(?:ed|s|ing)?|to|until|till|clos(?:ed|es|ing)|left|depart\w*|harvest\w*|discharged?|complet(?:ed?|ion)|stop(?:ped|s)?|demolished|left office|check[\s-]?out)\b(?:\s(?:date|time|on|year))?/i;
export const timeAt = (s: string): number | null => {
  const m = /^(\d{1,2})(?::|\.)(\d{2})(?::\d{2})?\s*([ap])?\.?m?\.?$|^(\d{1,2})\s*([ap])\.?m\.?$/i.exec(s.trim());
  if (!m) return null;
  const h = Number(m[1] ?? m[4]),
    half = (m[3] ?? m[5])?.toLowerCase(),
    H = half === "p" && h < 12 ? h + 12 : half === "a" && h === 12 ? 0 : h;
  return H > 24 ? null : H + Number(m[2] ?? 0) / 60;
};
export const CUT =
  /^(.+?)\s*(?:\u2013|\u2014|\s-\s|\bto\b|\buntil\b)\s*(.+)$|^(\d{3,4}|\d{1,2}:\d{2})\s?-\s?(\d{3,4}|\d{1,2}:\d{2}|present|now)$|^([A-Za-z]{3,9})\s?-\s?([A-Za-z]{3,9})$|^(-?\d+(?:\.\d+)?)\s?-\s?(\d+(?:\.\d+)?)(?![\d.])\s*((?!-\d)\S{0,4})$/i;
export const WHOLE =
  /\b(?:reign|dates?|years?|period|season|term|in office|office|shift|hours|opening|flower\w*|temperature|range|tolerance|tenure|life\s?span|lived|months?|when|price|salary|pay)\b/i;
export const BAND = /\b(?:age|aged|band|group|bracket|class|category|score|grade)\b/i;
/** A table of names and nothing but starts and ends, which has no number to be read as one: a rota, a list of who held a post and when. */
export function holdsEnds(cols: readonly Col[]): boolean {
  const full = (c: Col, ok: (s: string) => boolean) => {
      const v = c.raw.map(squash).filter((r) => r && !isGap(r));
      return v.length >= 3 && v.filter(ok).length >= v.length * 0.8;
    },
    time = (s: string) => timeAt(s) !== null,
    h = (c: Col) => squash(c.name.replace(/_/g, " "));
  return (
    cols.length >= 2 &&
    ((cols.some((c) => START.test(h(c)) && full(c, time)) && cols.some((c) => END.test(h(c)) && full(c, time))) ||
      cols.some((c) => WHOLE.test(h(c)) && !BAND.test(h(c)) && full(c, (s) => CUT.test(s) && /\d/.test(s))))
  );
}
