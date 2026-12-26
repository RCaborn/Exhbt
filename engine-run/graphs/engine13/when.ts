import { book } from "./num";
/** Times and stages as people write them at the top of a column or down the side of a table. Pure, with nothing to import, so the readers and the drawings share it. */
const COUNT: Record<string, number> = book({
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
});
const SPAN: Record<string, number> = book({ mi: 1 / 1440, h: 1 / 24, d: 1, w: 7, mo: 30.4375, mt: 30.4375, y: 365.25 });
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const STAGE =
  /^(.*?)\b(week|wk|day|visit|month|year|yr|session|round|stage|term|wave|phase|hour|lap|test|point|check|site|draft|version|iteration|season)[ _.-]*(\d+)\b(.*)$/i;
export type When = {
  kind: string;
  at: number;
  said: string;
  rest: string;
  round?: boolean;
  /** Its place is only an order: no one knows how long lay between. */ loose?: boolean;
};
/** Whether a heading is a time or a stage: "Jan", "FY2023", "2021/22", "Q3", "Week 4", "Visit 2 (kg)". */
export function whenOf(head: string): When | null {
  const h = head
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  let q = /^([a-z]{3,9})\.?(?:[ -]?'?(\d{4}|\d{2}))?$/i.exec(h);
  if (q) {
    const k = MONTHS.indexOf(q[1]!.slice(0, 3).toLowerCase()),
      full = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"][k];
    if (k >= 0 && full!.startsWith(q[1]!.toLowerCase().replace(/^sept$/, "sep"))) {
      const y = q[2] ? Number(q[2]) + (q[2].length === 2 ? 2000 : 0) : 0;
      return { kind: "Month", at: y * 12 + k, said: `${full!.charAt(0).toUpperCase()}${full!.slice(1, 3)}${y ? ` ${y}` : ""}`, rest: "" };
    }
  }
  // Days of the week and terms have no first one everywhere, so without a year they keep the file's order.
  q = /^(mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i.exec(h);
  if (q) return { kind: "Day", at: 0, said: h, rest: "", round: true };
  q = /^(spring|summer|autumn|fall|winter|michaelmas|hilary|lent|trinity|easter)(?: (?:term|semester))?(?: '?(\d{4}|\d{2}))?$/i.exec(h);
  if (q) {
    const y = q[2] ? Number(q[2]) + (q[2].length === 2 ? 2000 : 0) : 0,
      k = { spring: 1, lent: 1, hilary: 1, easter: 2, summer: 3, trinity: 3, autumn: 4, fall: 4, michaelmas: 4, winter: 5 }[q[1]!.toLowerCase()]!;
    return y ? { kind: "Term", at: y * 6 + k, said: h, rest: "" } : { kind: "Term", at: 0, said: h, rest: "", round: true };
  }
  q = /^(.*?)\b(?:(FY|AY|CY)\s?'?)?((?:19|20)\d\d)(?:\s?[/\u2013-]\s?(?:\d{4}|\d{2}))?$/i.exec(h);
  if (q && (q[1]!.trim() === "" || /[a-z]{3}/i.test(q[1]!)))
    return { kind: "Year", at: Number(q[3]), said: h.slice(q[1]!.length).replace(/^FY\s?/i, ""), rest: q[1]!.trim() };
  q = /^q([1-4])(?:\s?'?(\d{4}|\d{2}))?$/i.exec(h);
  if (q) {
    const y = q[2] ? Number(q[2]) + (q[2].length === 2 ? 2000 : 0) : 0;
    return { kind: "Quarter", at: y * 4 + Number(q[1]) - 1, said: `Q${q[1]}${y ? ` ${y}` : ""}`, rest: "" };
  }
  q = STAGE.exec(h);
  if (q && !q[4]!.trim()) {
    const w = q[2]!.toLowerCase().replace(/^wk$/, "week").replace(/^yr$/, "year"),
      W = w.charAt(0).toUpperCase() + w.slice(1);
    return { kind: W, at: Number(q[3]), said: `${W} ${q[3]}`, rest: q[1]!.trim() };
  }
  // "Baseline, 6 weeks, 6 months": how long after the start, in days.
  q = /^(?:at )?(?:the )?(?:baseline|start|outset)$/i.exec(h);
  if (q) return { kind: "Time", at: 0, said: h, rest: "" };
  q = new RegExp(
    `^(?:after |at |\\+\\s?)?(\\d+(?:\\.\\d+)?|${Object.keys(COUNT).join("|")})[ -]?(minutes?|mins?|hours?|hrs?|h|days?|weeks?|wks?|months?|mths?|years?|yrs?)(?: (?:later|on|after|in|follow[ -]?up))?$`,
    "i",
  ).exec(h);
  if (q)
    return {
      kind: "Time",
      at: (COUNT[q[1]!.toLowerCase()] ?? Number(q[1])) * SPAN[q[2]!.toLowerCase().replace(/^(mi|h|d|w|mo|mt|y).*$/, "$1")]!,
      said: h,
      rest: "",
    };
  q = /^(.*?)\s*\b(before|pre|during|mid|after|post|follow[ -]?up)$/i.exec(h);
  if (q)
    return {
      kind: "Stage",
      at: { before: 0, pre: 0, during: 1, mid: 1, after: 2, post: 2 }[q[2]!.toLowerCase()] ?? 3,
      said: h.slice(q[1]!.length).trim(),
      rest: q[1]!.trim(),
      loose: true,
    };
  // "Start" and "End", "Old" and "New", "Then" and "Now"
  q = /^(?:at )?(?:the )?(?:end|finish)$/i.exec(h);
  if (q) return { kind: "Time", at: 1e6, said: h, rest: "", loose: true };
  q = /^(old|original|then|new|now)$/i.exec(h);
  if (q) return { kind: "Version", at: /^n/i.test(q[1]!) ? 1 : 0, said: h, rest: "", loose: true };
  // "First design, second design, final design"
  q = /^(first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|final|last|original|new|old|current|previous) ([a-z]{3,})$/i.exec(h);
  if (q)
    return {
      kind: q[2]!.charAt(0).toUpperCase() + q[2]!.slice(1).toLowerCase(),
      at: {
        old: 0,
        original: 0,
        previous: 0,
        first: 1,
        "1st": 1,
        second: 2,
        "2nd": 2,
        third: 3,
        "3rd": 3,
        fourth: 4,
        "4th": 4,
        fifth: 5,
        "5th": 5,
        new: 8,
        current: 8,
        final: 9,
        last: 9,
      }[q[1]!.toLowerCase()]!,
      said: h,
      rest: "",
      loose: true,
    };
  return null;
}
/** The kinds a cell down the side of a table can be. "Site 1" and "Test 2" number things there, not times. */
const IN_CELLS = /^(?:Month|Day|Term|Quarter|Week|Visit|Session|Round|Wave|Phase|Hour|Time|Stage|Year|Lap)$/;
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
  TERMS = [/^(?:autumn|fall|michaelmas)/i, /^winter/i, /^(?:spring|lent|hilary)/i, /^(?:summer|easter|trinity)/i];
/** A column of times written as words, in their own order: the words, where each stands, and which each row is. Null when any cell is something else, or when there are fewer than three. */
export function timesIn(cells: string[], gap: (s: string) => boolean): { kind: string; levels: string[]; at: number[]; lv: Int16Array } | null {
  const full = cells.filter((c) => !gap(c)),
    kinds = new Set<string>();
  if (full.length < 3 || full.length > 50_000) return null;
  const seen = new Map<string, { w: When; own: string }>();
  for (const c of full) {
    const k = c.trim().toLowerCase();
    if (seen.has(k)) continue;
    const w = whenOf(c);
    if (!w || !IN_CELLS.test(w.kind) || seen.size > 60) return null;
    kinds.add(`${w.kind}|${w.rest.toLowerCase()}`);
    seen.set(k, { w, own: c.trim() });
  }
  if (kinds.size !== 1 || seen.size < 3) return null;
  const kind = [...kinds][0]!.split("|")[0]!;
  let q = [...seen.entries()].map(([k, v], i) => ({ k, own: v.w.kind === "Month" ? v.w.said : v.own, at: v.w.at, w: v.w, i }));
  const inFile = full.length === seen.size;
  if (q.every((v) => v.w.round)) {
    if (!inFile) {
      const place = (s: string) => (kind === "Day" ? DAYS.indexOf(s.slice(0, 3)) : TERMS.findIndex((r) => r.test(s)));
      q.sort((a, b) => place(a.k) - place(b.k));
    }
    q = q.map((v, i) => ({ ...v, at: i }));
  } else {
    // Months with no year that turn over once run on into the next one.
    if (kind === "Month" && inFile && q.every((v) => v.at < 12)) {
      const on = (l: typeof q): typeof q | null => {
          const down = l.flatMap((v, i) => (i && v.at < l[i - 1]!.at ? [i] : []));
          return down.length === 1 && l[l.length - 1]!.at < l[0]!.at ? l.map((v, i) => (i >= down[0]! ? { ...v, at: v.at + 12 } : v)) : null;
        },
        // A file kept with its newest month first runs the same way read from its foot, as long as no month is missing.
        back = on([...q].reverse());
      q = on(q) ?? (back?.every((v, i) => !i || v.at - back[i - 1]!.at === back[1]!.at - back[0]!.at) ? back : q);
    }
    q.sort((a, b) => a.at - b.at);
    if (q.some((v) => v.w.loose) || kind === "Term") q = q.map((v, i) => ({ ...v, at: i }));
  }
  if (new Set(q.map((v) => v.at)).size !== q.length) return null;
  const to = new Map(q.map((v, i) => [v.k, i]));
  return {
    kind,
    levels: q.map((v) => v.own),
    at: q.map((v) => v.at),
    lv: Int16Array.from(cells, (c) => (gap(c) ? -1 : to.get(c.trim().toLowerCase())!)),
  };
}
