import { normaliseUnit } from "./num";

/**
 * The moment a title names. "The silo passed its alarm at 14:20" is about the reading at 14:20, wherever the highest one is. A title gives such a place by the clock, by the
 * date, by a number in the unit of the line ("at 2.5 m", "after 40 minutes") or by what the line counts ("in week 6").
 */
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"],
  WORDS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"],
  /** Words that lead to a moment. "From 9:00", "until week 4" and "every 5 m" lead to a stretch or a step. */ LEAD =
    "\\b(?:at|by|on|in|around|about|after|near|just|roughly|nearly|almost)(?: the| about| around| only| just| roughly| exactly)?",
  LONG: Record<string, string> = {
    s: "s(?:ec(?:ond)?s?)?",
    min: "min(?:ute)?s?",
    mins: "min(?:ute)?s?",
    minutes: "min(?:ute)?s?",
    h: "h(?:(?:ou)?rs?)?",
    hours: "h(?:(?:ou)?rs?)?",
    d: "d(?:ays?)?",
    days: "d(?:ays?)?",
    weeks: "w(?:ee)?ks?",
    m: "m(?:et(?:re|er)s?)?",
    km: "k(?:m|ilomet(?:re|er)s?)",
    "\u00b0C": "(?:\u00b0 ?C?|degrees(?: C)?|C)",
    years: "y(?:ea)?rs?",
  },
  esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export type Line = {
  /** Where each row stands: a number of days since 1970 for dates. */ at: readonly (number | null)[];
  dated: boolean;
  unit?: string;
  /** What the line counts: "week", "cycle", "Distance". */ name?: string;
};
/** The rows that stand at the one place the title names, first to last, or none. */
export function rowsAt(title: string, l: Line): number[] {
  const t = title.replace(/\u00a0/g, " "),
    X = l.at.flatMap((x, i) => (x === null ? [] : [{ x, i }]));
  if (X.length < 3) return [];
  const pick = (is: (x: number) => boolean) => X.filter((q) => is(q.x)).map((q) => q.i);
  if (l.dated) {
    const day = (x: number) => new Date(Math.floor(x + 1e-6) * 864e5),
      dates = [
        ...t.matchAll(
          /\b(\d{1,2})(?:st|nd|rd|th)? (?:of )?([A-Z][a-z]{2})[a-z]*(?: (\d{4}))?\b|\b([A-Z][a-z]{2})[a-z]* (\d{1,2})(?:st|nd|rd|th)?\b(?!\d)/g,
        ),
      ]
        .map((m) => ({ d: Number(m[1] ?? m[5]), mo: MONTHS.indexOf((m[2] ?? m[4])!.toLowerCase()), y: m[3] ? Number(m[3]) : 0, at: m.index }))
        .filter((q) => q.mo >= 0 && q.d > 0 && q.d < 32),
      onDay = (x: number) =>
        dates.some((q) => day(x).getUTCDate() === q.d && day(x).getUTCMonth() === q.mo && (!q.y || day(x).getUTCFullYear() === q.y)),
      clocks = [...t.matchAll(new RegExp(`${LEAD} (\\d{1,2})[:.](\\d{2})(?: ?([ap])\\.?m\\b\\.?)?(?![\\d%])`, "gi"))]
        .map((m) => (Number(m[1]) % (m[3] ? 12 : 24)) * 60 + Number(m[2]) + (m[3]?.toLowerCase() === "p" ? 720 : 0))
        .concat(
          [...t.matchAll(new RegExp(`${LEAD} (\\d{1,2}) ?([ap])\\.?m\\b`, "gi"))].map(
            (m) => (Number(m[1]) % 12) * 60 + (m[2]!.toLowerCase() === "p" ? 720 : 0),
          ),
        );
    if (clocks.length === 1) {
      const l1 = pick((x) => Math.abs((((x % 1) + 1) % 1) * 1440 - clocks[0]!) < 0.6 && (!dates.length || onDay(x)));
      // The same hour comes round every day: with no date beside it, it is no one moment.
      return dates.length || new Set(l1.map((i) => Math.floor(l.at[i]!))).size === 1 ? l1 : [];
    }
    if (clocks.length > 1 || dates.length !== 1 || !new RegExp(`${LEAD} $`, "i").test(t.slice(0, dates[0]!.at))) return [];
    return pick(onDay);
  }
  const u = normaliseUnit(l.unit ?? ""),
    N = `(-?\\d[\\d,]*(?:\\.\\d+)?|${WORDS.join("|")})`,
    head = (l.name ?? "")
      .replace(/[,(].*$/, "")
      .trim()
      .toLowerCase()
      .replace(/s$/, ""),
    num = (w: string) => (WORDS.includes(w.toLowerCase()) ? WORDS.indexOf(w.toLowerCase()) + 1 : Number(w.replace(/,/g, ""))),
    said = [
      ...(u ? [...t.matchAll(new RegExp(`${LEAD} ${N}[ -]?(?:${LONG[u] ?? LONG[l.unit!] ?? esc(l.unit!)})(?![\\w/])`, "gi"))] : []),
      ...(/^[a-z]{3,}$/.test(head) && !/^(?:time|date|value|number)$/.test(head)
        ? [...t.matchAll(new RegExp(`\\b${esc(head)} (?:of )?${N}(?![\\w%.]*\\d)`, "gi"))]
        : []),
    ].map((m) => num(m[1]!));
  if (new Set(said).size !== 1 || /\b(?:between|from|until|since)\b/i.test(t)) return [];
  return pick((x) => Math.abs(x - said[0]!) < 1e-6);
}
