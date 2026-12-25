import { tracks as pairOf } from "./curve/tracks";
import { bodeIn } from "./tracks-bode";
import { cellNumber } from "../num";
import type { Col, Table } from "../table";
import { heading } from "./curve/worked";
import { FALSE, strays } from "./curve/shared";
import { cap, has, kept, low, numbers, squash } from "./kit";
import type { Material, Offer } from "./types";

/**
 * Which tables hold several things measured along one line, and what each of them is called. Everything here is asked of every table there is, so each test
 * of the headings comes before any look at the rows.
 */
/** How one thing is drawn: a line with its readings; strokes up from nothing; the same hung from the top; a line with a stroke from nothing at every reading; a line on a scale that runs downwards. */
export type Way = "line" | "stem" | "hung" | "zero" | "down";
export type As = "strips" | "kite" | "core" | "beds";
/** At most this many strips, and this many for a core, whose strips are narrow. */
export const MOST = 6;

const text = (m: Material): string => m.wrote ?? m.text,
  esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  vals = (c: Col): number[] => [...(c.num ?? [])].filter((v) => !Number.isNaN(v));

/* ---------------- what things are called ---------------- */

const LONG: Record<string, string> = {
  bp: "blood pressure",
  sys: "systolic",
  dia: "diastolic",
  hr: "heart rate",
  resp: "respiratory",
  temp: "temperature",
  sal: "salinity",
  cond: "conductivity",
  freq: "frequency",
  precip: "rain",
  elev: "height",
  alt: "height",
  dist: "distance",
  rh: "relative humidity",
};
/** Units a write-up puts in brackets after a thing's name. An abbreviation there, "heart rate (HR)", is no unit. */
const UNITS =
  "\\u00b0[CF]|%|knots|bpm|mph|mm|cm|m|km|kg|g|mg|L|ml|W|kW|V|mV|A|mA|N|kN|Pa|kPa|hPa|mbar|lux|dB|Hz|kHz|m/s|km/h|mg/L|\u00b5g/L|mmol/L|NTU|ppm|ppt";
/** "Resp rate" as the write-up says it, "Respiratory rate": a cut-off word is made whole by the only word there that starts so. */
export function whole(name: string, m: Material): string {
  const T = text(m);
  if (/^pH\b/.test(name)) return name;
  return cap(
    name
      .split(" ")
      .map((w) => {
        const k = w.toLowerCase();
        if (!/^[A-Za-z]{2,6}$/.test(w) || (k.length > 2 && new RegExp(`\\b${k}\\b`, "i").test(T) && !(k in LONG))) return w;
        if (k in LONG && (k.length > 2 || w === w.toUpperCase())) return LONG[k]!;
        const long = k.length > 2 ? [...new Set((T.match(new RegExp(`\\b${k}[a-z]{3,}\\b`, "gi")) ?? []).map((q) => q.toLowerCase()))] : [];
        return long.length === 1 ? long[0]! : w;
      })
      .join(" "),
  );
}
/** A unit of two parts written after a heading with no brackets, "nitrate mg/L", "flow l_per_min": it is taken whole, or the reader gets "Nitrate mg, L". */
const PART = "(?:[\\u00b5\\u03bcunmkMGp]?(?:mol|g|U|IU|L|l|m|M|W|J|N|kat|eq|cd|S)|cells?|counts?|beats|breaths|kcal|µatm)",
  BARE = new RegExp(
    `^(.*[A-Za-z)][A-Za-z)]+)[ _](${PART}) ?(?:/|_per_| per ) ?((?:[munkdc]?(?:L|l|m|g|mol)[23]?|min(?:ute)?|hr?|hour|day|s|sec|kg|ha|km)|m[²³])$`,
  );
/** A heading as a reader knows it. A last word the write-up puts straight after numbers is the unit ("flow cumecs"), and so is what follows this column's own highest or lowest there ("95 mmHg"). A letter the formula uses goes. */
export function called(c: Col, m: Material): { name: string; unit?: string } {
  const h = heading(c, m),
    T = text(m);
  let { name, unit } = h;
  if (unit === "count") unit = undefined;
  const bare = BARE.exec(squash(c.name));
  if (bare) [name, unit] = [cap(bare[1]!.replace(/_/g, " ")), `${bare[2]!}/${bare[3]!}`];
  // A line headed by its unit alone, "Mins", is the time in that unit.
  const alone = /^(mins?|minutes|hrs|hours|secs?|seconds)$/i.exec(name);
  if (alone && !unit) [name, unit] = ["Time", { m: "min", h: "hours", s: "seconds" }[alone[1]![0]!.toLowerCase()]];
  // "Later than 8 weeks" is a name to its end.
  const last = /^(.*[^\d\s]) ([A-Za-z]{2,10})$/.exec(name);
  if (!unit && last && new RegExp(`\\d ?${esc(last[2]!)}\\b`).test(T)) [name, unit] = [last[1]!, last[2]!];
  if (!unit) unit = /[([] *(weeks|days|hours|minutes|seconds|months|years) *[)\]] *$/i.exec(c.name)?.[1]?.toLowerCase();
  if (!unit) {
    const v = vals(c),
      seen = [Math.max(...v), Math.min(...v)].map(
        (x) =>
          new RegExp(`(?<![\\d.])${esc(String(x))} ?(mmHg|bpm|cumecs|kNm|ppt|psu|ppm|mg/L|µg/L|NTU|lux|hPa|mbar|m/s|km/h)(?![A-Za-z])`).exec(T)?.[1],
      );
    unit = seen.find(Boolean);
  }
  if (!unit) unit = /[([] *(knots|metres|litres) *[)\]] *$/i.exec(c.name)?.[1]?.toLowerCase();
  name = name
    .replace(/[\s,;:]+$/, "")
    .replace(/ [A-Z]$/, "")
    // The one name that starts small and stays so.
    .replace(/^PH\b/, "pH")
    .replace(/^(?:mean|total|daily|monthly|hourly) (?=\w{4})/i, "");
  const full = whole(name, m);
  if (!unit && full.length > 3) unit = new RegExp(`\\b${esc(full)} \\((${UNITS})\\)`, "i").exec(T)?.[1];
  // "Paces from the wall" is a distance, in paces.
  const paced = !unit && /^(paces|strides|metres) ((?:from|along|inland|upstream|downstream)\b.*)$/i.exec(full);
  if (paced) return { name: `Distance ${paced[2]!}`, unit: paced[1]!.toLowerCase() };
  return { name: full, ...(unit ? { unit } : {}) };
}

/** What a reader would also call it. A title that says "the river" is about the flow. */
const ALSO: [RegExp, RegExp][] = [
  [/\b(?:rain|rainfall|precipitation)\b/i, /^(?:rain\w*|wet\w*|dry|dri\w+|downpour|precipitation|shower\w*)$/],
  [/\b(?:flow|discharge|stage|river level)\b/i, /^(?:river|stream|flood\w*|discharge|flow\w*|beck|burn)$/],
  [/\btemperature\b/i, /^(?:warm\w*|hot\w*|cold\w*|cool\w*|heat\w*|temperature\w*|fever\w*)$/],
  [/\b(?:score|total)\b/i, /^(?:scores?|totals?|scored)$/],
  [/\b(?:deflection|settlement|sag)\b/i, /^(?:sag\w*|deflect\w*|bend|bends|bent|settl\w*|sank)$/],
  [/\b(?:pulse|heart rate)\b/i, /^(?:heart\w*|pulse)$/],
  [/\brespiratory\b/i, /^(?:breath\w*|respirat\w*)$/],
  [/\b(?:oxygen|spo2|saturation)\b/i, /^(?:oxygen|saturations?|spo2)$/i],
  [/\bglucose\b/i, /^(?:sugars?|glucose)$/],
  [/\bsalinity\b/i, /^(?:salt\w*|salin\w*)$/],
  [/\bwidth\b/i, /^(?:wid(?:e|er|est|en\w*)|narrow\w*)$/],
  [/\bdepth\b/i, /^(?:deep\w*|shallow\w*)$/],
  [/\bheight\b/i, /^(?:tall\w*|high)$/],
  [/\b(?:slope|gradient)\b/i, /^(?:steep\w*|gradient\w*)$/],
  [/\b(?:speed|pace|velocity)\b/i, /^(?:fast\w*|slow\w*|speed\w*|quick\w*)$/],
  [/\bshear\b/i, /^shear\w*$/],
  [/\bmoment\b/i, /^moments?$/],
  [/\blight\b/i, /^(?:light\w*|bright\w*|dark\w*)$/],
  [/\bwind\b/i, /^(?:wind\w*|gust\w*)$/],
];
const NONE = /^(?:the|and|per|for|with|each|from|over|along|height|level|rate|mean|total|percent)$/;
/** The words of a title that speak of a thing, by where they stand in it: its own name's, or an everyday word for it. */
export function spokenAt(name: string, others: readonly string[], title: string): number {
  const words = (s: string) => (s.toLowerCase().match(/[a-z][a-z0-9]{2,}/g) ?? []).map((w) => w.replace(/(?<=\w{3})(?:(?<!s)es|(?<!s)s)$/, "")),
    rest = new Set(others.flatMap(words)),
    mine = words(name).filter((w) => !rest.has(w) && (!NONE.test(w) || words(name).length === 1)),
    also = ALSO.filter(([n]) => n.test(name) && !others.some((o) => n.test(o))).map(([, w]) => w);
  for (const q of title.matchAll(/[A-Za-z][A-Za-z0-9]{2,}/g)) {
    const w = q[0].toLowerCase(),
      s = w.replace(/(?<=\w{3})(?:(?<!s)es|(?<!s)s)$/, "");
    if (
      mine.some(
        (k) =>
          k === s ||
          (/ness$/.test(k) && w.replace(/(?:er|est|ness)$/, "") === k.slice(0, -4)) ||
          (k.length > 4 && s.length > 4 && (k.startsWith(s) || s.startsWith(k))),
      ) ||
      also.some((r) => r.test(w))
    )
      return q.index;
  }
  return -1;
}
/** Whether the write-up speaks of a column at all, by its name in full or an everyday word for it. */
const spoken = (c: Col, others: readonly Col[], m: Material): boolean =>
  spokenAt(
    called(c, m).name,
    others.filter((o) => o !== c).map((o) => called(o, m).name),
    text(m),
  ) >= 0;

/** Both ends of a reading by one name: "Blood pressure, systolic" and "diastolic" are the blood pressure. */
export const pairName = (n: string): string =>
  cap(
    lower(n)
      .replace(/\b(?:systolic|diastolic|maximum|minimum|max|min|highest|lowest)\b/gi, "")
      .replace(/\s+/g, " ")
      .trim() || n,
  );
/** A name inside a sentence. "SpO2" and "NEWS2 total" keep their capitals. */
export const lower = (s: string): string => (/^\S*[a-z]?[A-Z]\S*[A-Z\d]/.test(s) ? s : low(s));

/* ---------------- the line it is all measured along ---------------- */

const TIME = /\b(?:date|datetime|timestamp|time|hours?|hrs?|minutes?|mins?|seconds?|days?|weeks?|months?|years?)\b/i,
  UP = /\b(?:depth|height|altitude|alt|elevation|elev|below (?:surface|ground))\b/i,
  WAY =
    /\b(?:distance|dist|chainage|position|along|station|(?:paces?|strides?|metres?|m|km) (?:from|along|inland|upstream|downstream)|paces|x|offset|displacement|crank angle|angle)\b/i,
  FREQ = /\bfreq(?:uency)?\b/i,
  words = (c: Col): string => `${c.name.replace(/_/g, " ")} ${c.say ?? ""}`;
export type Line = { col: Col; kind: "time" | "up" | "way" | "freq"; /** A second column with the time of day. */ clock?: Col };
const CLOCK = /^\s*(\d{1,2})[:.](\d\d)(?::\d\d)?\s*$/;
export const minutes = (s: string): number | null => {
  const q = CLOCK.exec(s);
  return q && Number(q[1]) < 25 && Number(q[2]) < 60 ? Number(q[1]) * 60 + Number(q[2]) : null;
};
/** What came out for each row, however the rows are sorted: how long a runner took, how tall a plant was. Nothing was measured along it. */
const RESULT =
    /\b(?:finish(?:ing)?|race|reaction|response|completion|waiting|journey|travel|delivery|recovery|cooking|setting|run|total|average|mean|best|spent|taken) (?:time|minutes|hours|days|distance)\b|\btime (?:taken|spent|to )|\b(?:minutes|hours|days) (?:taken|spent|to )|\b(?!(?:water|tide|tidal|cliff|shore|mast|tower|sensor|probe|core|soil|ground|geopotential|station|the|above|sample|sampling|mean|slope|bed|wall)\b)[a-z]{3,} (?:height|elevation)\b/i,
  STOP =
    /\b(?:station|site|stop|stage|visit|sample|reading|quadrat|point|level|layer|bed|unit|step|day|date|month|week|year|season|phase|period|time|event|note|remark|comment|weather|location|place|run|cast)s?\b/i;
/** A name of its own for every row, a person's, a plant's or a firm's: the rows are things put in order, and no one thing was followed along them. */
const eachIsAThing = (t: Table, rows: readonly number[]): boolean =>
  t.cols.some(
    (c, k) =>
      k < 3 &&
      !c.made &&
      !c.num &&
      (c.type === "group" || c.type === "label" || c.type === "other") &&
      !STOP.test(words(c)) &&
      rows.length > 5 &&
      new Set(rows.map((i) => c.raw[i])).size === rows.length &&
      rows.every((i) => has(c, i) && minutes(c.raw[i]!) === null && c.raw[i]!.length < 40),
  );
/** The column everything else is measured along: it only goes one way, and it is a time, a distance, a depth, a frequency or the months. */
export function lineOf(t: Table): Line | null {
  if (t.n < 6 || t.n > 6000) return null;
  const rows = kept(t);
  // "Station 1, 2, 3" only says which came first. How far along each one is, is the line.
  const cols = t.cols.filter((c) => !c.made).slice(0, 3),
    count = (c: Col) => Number(c.type === "order" && !c.levels && /\b(?:station|site|sample|point|stop)\b/i.test(words(c)));
  for (const c of [...cols].sort((a, b) => count(a) - count(b))) {
    const w = words(c),
      kind =
        c.type === "date"
          ? "time"
          : FREQ.test(w)
            ? "freq"
            : UP.test(w)
              ? "up"
              : TIME.test(w)
                ? "time"
                : WAY.test(w) || /^x$/i.test(plain(c))
                  ? "way"
                  : null;
    if (!kind || (kind === "time" && c.type === "group" && !c.levels)) continue;
    if (kind !== "freq" && c.type !== "date" && (RESULT.test(w) || eachIsAThing(t, rows))) continue;
    let at = rows.map((i) => (!has(c, i) ? NaN : c.levels && c.lv ? c.lv[i]! : (c.num?.[i] ?? NaN)));
    if (at.some(Number.isNaN)) continue;
    const days =
      c.type === "date" && at.every((v) => v % 1 === 0)
        ? t.cols.find((q) => q !== c && /\btime\b/i.test(words(q)) && rows.every((i) => minutes(q.raw[i] ?? "") !== null))
        : undefined;
    if (days) at = at.map((v, k) => v + minutes(days.raw[rows[k]!]!)! / 1440);
    const d = at.slice(1).map((v, k) => v - at[k]!);
    if (!d.length || !(d.every((v) => v > 0) || d.every((v) => v < 0))) continue;
    return { col: c, kind, ...(days ? { clock: days } : {}) };
  }
  return null;
}
const plain = (c: Col): string => squash(c.name.replace(/\(.*\)/, "").replace(/_/g, " "));

/* ---------------- what is measured ---------------- */

const CODE = /\b(?:id|no|number|ref|site|plot|station|sample|row|index|bed|step|count of)\b/i;
/** The things measured beside the line, without a second reading of the same thing by another way and without what the write-up leaves out. */
export function measured(t: Table, L: Line, m: Material): Col[] {
  const all = numbers(t, 4).filter(
    (c) => c !== L.col && c !== L.clock && !c.errorOf && c.type !== "order" && !CODE.test(plain(c)) && new Set(vals(c)).size > 2,
  );
  return all.filter((c, k) => {
    const a = called(c, m);
    return !all.slice(0, k).some((o) => {
      const b = called(o, m);
      return a.unit === b.unit && a.name !== b.name && a.name.toLowerCase().startsWith(`${b.name.toLowerCase()},`);
    });
  });
}
/** Two ends of one reading, "BP sys" and "BP dia", "Temp min" and "Temp max": one strip, a stroke from one to the other. */
const ENDS: [RegExp, RegExp][] = [
  [/\bsys(?:tolic)?\b/i, /\bdia(?:stolic)?\b/i],
  [/\bmax(?:imum)?\b/i, /\bmin(?:imum)?\b/i],
  [/\bhigh(?:est)?\b/i, /\blow(?:est)?\b/i],
];
export function endsOf(C: readonly Col[]): [Col, Col][] {
  const bare = (c: Col, re: RegExp) => squash(c.name.replace(/_/g, " ").replace(re, " ")).toLowerCase();
  return ENDS.flatMap(([hi, lo]) =>
    C.filter((c) => hi.test(c.name.replace(/_/g, " "))).flatMap((a): [Col, Col][] => {
      const b = C.find((c) => c !== a && lo.test(c.name.replace(/_/g, " ")) && bare(c, lo) === bare(a, hi));
      return b && a.num!.every((v, i) => Number.isNaN(v) || Number.isNaN(b.num![i]!) || v >= b.num![i]!) ? [[a, b]] : [];
    }),
  );
}
/** The same things measured in two or three places, a column for each: "Ayr rain", "Ayr temperature", "Hull rain", "Hull temperature". */
export function placesOf(C: readonly Col[], m: Material): { places: string[]; things: { name: string; unit?: string }[]; at: Col[][] } | null {
  if (C.length < 4 || C.length > 9) return null;
  const H = C.map((c) => ({ c, ...called(c, m) })),
    W = H.map((h) => h.name.split(" "));
  // A place's name may be one word or two, so each beginning that several columns share is tried with each other one.
  const by = new Map<string, typeof H>();
  for (const k of [1, 2, 3])
    H.forEach((h, i) => {
      const p = W[i]!.slice(0, k).join(" ");
      if (W[i]!.length > k) by.set(p, [...(by.get(p) ?? []), h]);
    });
  const P = [...by].filter(([, l]) => l.length > 1 && l.length < C.length),
    rest = (p: string, h: (typeof H)[number]) =>
      h.name
        .slice(p.length + 1)
        .replace(/^(?:mean|total|average|monthly) /i, "")
        .toLowerCase(),
    fits = (S: typeof P) => {
      const n = S[0]![1].length,
        things = S[0]![1].map((h) => rest(S[0]![0], h));
      return (
        S.every(([, l]) => l.length === n) &&
        n * S.length === C.length &&
        new Set(S.flatMap(([, l]) => l)).size === C.length &&
        new Set(things).size === n &&
        S.every(([p, l]) => things.every((q) => l.some((h) => rest(p, h) === q)))
      );
    },
    sets = P.flatMap((a, i) => P.slice(i + 1).flatMap((b, j) => [[a, b], ...P.slice(i + j + 2).map((c) => [a, b, c])])),
    S = sets.find(fits)?.sort((a, b) => C.indexOf(a[1][0]!.c) - C.indexOf(b[1][0]!.c));
  if (!S) return null;
  const things = S[0]![1].map((h) => rest(S[0]![0], h)),
    at = S.map(([p, l]) => things.map((q) => l.find((h) => rest(p, h) === q)!));
  return {
    places: S.map(([p]) => p),
    things: things.map((q, j) => ({
      name: whole(cap(q), m),
      ...(at.map((l) => l[j]!.unit).find(Boolean) ? { unit: at.map((l) => l[j]!.unit).find(Boolean)! } : {}),
    })),
    at: at.map((l) => l.map((h) => h.c)),
  };
}
const RAIN = /\b(?:rain|rainfall|precipitation|snowfall)\b/i,
  ANSWERS = /\b(?:flow|discharge|stage|level|depth|turbidity|moisture|runoff)\b/i,
  SAGS = /\b(?:deflection|settlement|sag|subsidence)\b/i;
/** How each thing is drawn. Rain falls in an amount for each step, so it is strokes: from the top where the river that answers it is drawn below. What runs from one side of nothing to the other is drawn from nothing. What sags hangs down. */
export function wayOf(name: string, V: readonly number[], others: readonly string[]): Way {
  if (RAIN.test(name)) return others.some((o) => ANSWERS.test(o)) ? "hung" : "stem";
  if (SAGS.test(name) && V.every((v) => v >= 0)) return "down";
  if (
    /\b(?:shear|moment|axial|thrust)\b/i.test(name) ||
    (Math.min(...V) < 0 && Math.max(...V) > 0 && !/temp|gain|phase|charge|potential|volt/i.test(name))
  )
    return "zero";
  return "line";
}

/* ---------------- levels a write-up measures against ---------------- */

export type Level = { v: number; name: string; /** What passes it is over it, or under it. */ side: 1 | -1 };
const NEEDED =
    /\b(?:must|should|needs?|needed|has to|have to|required?|recommend\w*|guidance|guidelines?|advice|safe\w*|legal\w*|allowed|once|kills?|killed|only (?:if|when))\b/i,
  LIMIT = /\b(limit|threshold|target|standard|trigger|guideline|maximum allowed|minimum allowed)\b/i;
/** The levels the write-up holds a thing against: "a limit of 13.9 mm", "a total of 5 or more for urgent review". At most two. */
export function levelsOf(
  name: string,
  unit: string | undefined,
  V: readonly number[],
  others: readonly string[],
  m: Material,
  alone = false,
): Level[] {
  const out: Level[] = [],
    lo = Math.min(...V),
    hi = Math.max(...V),
    fits = (v: number) => v > lo && v < hi + (hi - lo) * 0.3,
    lines = [...m.sentences.map((s) => s.text), ...(m.wrote ?? "").split(/\n/).filter((l) => l.length < 80 && LIMIT.test(l))],
    put = (v: number, n: string, side: 1 | -1) => {
      if (fits(v) && !out.some((q) => q.v === v) && out.length < 2) out.push({ v, name: cap(n), side });
    };
  // "Back under the threshold at 47.3" gives a reading, not the threshold: a number the file holds is a level only where it is tied to the word itself.
  const read = (v: number, s: string, at: number, w: RegExpExecArray): boolean =>
    V.includes(v) &&
    !/^[^\d.;]{0,12}\b(?:of|is|was|at|to|=|:)? ?(?:about |just )?$/.test(
      at > w.index ? s.slice(w.index + w[0].length, at).replace(/\bat $/, "at a reading ") : "no",
    ) &&
    !(at < w.index && /^\S* ?\S{1,8} ?(?:[a-z]+ )?$/.test(s.slice(at, w.index)));
  for (const s of lines) {
    const about = spokenAt(name, others, s) >= 0;
    // "14 days in a row at 27 °C or more" tells what happened. A level is one that something follows from.
    for (const q of s.matchAll(
      /(?<![\d.])(\d+(?:\.\d+)?)\s?([^\s\d.,;()]{1,8})?(?: or (more|above|over|higher|greater|less|below|under|lower))(?:(?:, or [^,;.]{3,30},)? (?:(?:calls?|asks?) for|for|needs|means|triggers) (?:an? |the )?([a-z]+(?: (?!(?:and|or|in|on|at|by|to|of|is|was)\b)[a-z]+)?))?/g,
    ))
      if (
        // "Fish need 5 mg/L or more" doesn't say of what, where only one thing here is measured in mg/L.
        (about || (alone && !!unit && q[2] === unit)) &&
        (q[4] !== undefined || LIMIT.test(s) || /\b(?:must|should|allowed|level|counts? as|counted as|needs?)\b/i.test(s)) &&
        (!q[2] || q[2] === unit) &&
        !(q[4] === undefined && / in any /.test(s.slice(q.index, q.index + 40)))
      )
        put(Number(q[1]), q[4] ?? (!LIMIT.test(s) && /\bneeds?\b/i.test(s) ? "needed" : "limit"), /less|below|under|lower/.test(q[3]!) ? -1 : 1);
    // "Seeds are killed once the heap reaches at least 55 °C", "it should stay under 25 °C": something follows from it, so it is a level too.
    if (unit && NEEDED.test(s))
      for (const q of s.matchAll(
        new RegExp(
          `\\b(at least|no less than|not (?:fall |drop )?below|at most|no more than|not (?:go |rise )?(?:above|over)|stay (?:under|below)|kept? (?:under|below)) (?:about )?(\\d+(?:\\.\\d+)?) ?${esc(unit)}(?![A-Za-z/])`,
          "gi",
        ),
      )) {
        const least = /least|less|not.*below/i.test(q[1]!);
        put(Number(q[2]), least ? "needed" : "limit", 1);
      }
    const w = LIMIT.exec(s);
    if (w && unit)
      for (const q of s.matchAll(new RegExp(`(?<![\\d.])(\\d+(?:\\.\\d+)?) ?${esc(unit)}(?![A-Za-z/])`, "g")))
        if (Math.abs(q.index - w.index) < 60 && !/\bby (?:about |only |just )?$/.test(s.slice(0, q.index)) && !read(Number(q[1]), s, q.index, w))
          put(Number(q[1]), w[1]!.toLowerCase().replace(/ allowed$/, ""), /\b(?:minimum|at least|lowest)\b/i.test(s) ? -1 : 1);
  }
  // A level that no reading comes near a write-up's word for is its own sentence's business, and one that is only the highest reading again is no level.
  return out.filter((l) => l.v !== hi).sort((a, b) => a.v - b.v);
}

/* ---------------- how much of each thing: kites, and the shares of a core ---------------- */

const KINDS =
  /\b(?:quadrat\w*|transect\w*|zonation|zones?|cover|abundan\w+|species|densit(?:y|ies)|pollen|spores?|diatoms?|foraminifera|taxa|taxon|shells?|sherds?|artefacts?)\b/i;
export const kiteCols = (t: Table, L: Line, m: Material): Col[] => {
  if (L.kind === "time" || L.kind === "freq" || t.n > 60) return [];
  const C = measured(t, L, m).filter(
    (c) => !UP.test(words(c)) && !WAY.test(words(c)) && !/\b(?:temp|ph|slope|angle|moisture|salinity)\b/i.test(words(c)),
  );
  if (C.length < 3 || !KINDS.test(`${text(m)} ${t.cols.map(words).join(" ")}`)) return [];
  const V = C.map(vals),
    units = new Set(C.map((c) => called(c, m).unit ?? ""));
  if (V.some((v) => v.some((x) => x < 0)) || units.size > 2 || [...units].some((u) => u && u !== "%")) return [];
  return C;
};
/** "Marram covered 81% at 10 paces": covers headed by the plant alone are percentages, where the write-up gives the highest of two of them so and no heading has a unit. */
export const covers = (C: readonly Col[], m: Material): boolean =>
  C.every((c) => !called(c, m).unit && !/\b(?:no|number|count|counted|n)\b|%/i.test(words(c)) && Math.max(...vals(c)) <= 100) &&
  C.filter((c) => new RegExp(`(?<![\\d.])${esc(String(Math.max(...vals(c))))} ?(?:%|per cent\\b)`).test(text(m))).length > 1;
/** Whether most of them come and go along the line: a kite is for things that are nowhere in part of it. */
export const comeAndGo = (C: readonly Col[]): boolean =>
  C.filter((c) => vals(c).filter((v) => v === 0).length >= vals(c).length * 0.2).length >= C.length * 0.6;

/** English for the plants and creatures a core or a shore is counted in. Used only where the write-up uses the English itself. */
const PLANTS: Record<string, [string, "tree" | "open"]> = {
  betula: ["birch", "tree"],
  pinus: ["pine", "tree"],
  quercus: ["oak", "tree"],
  ulmus: ["elm", "tree"],
  alnus: ["alder", "tree"],
  corylus: ["hazel", "tree"],
  tilia: ["lime", "tree"],
  fraxinus: ["ash", "tree"],
  fagus: ["beech", "tree"],
  salix: ["willow", "tree"],
  picea: ["spruce", "tree"],
  carpinus: ["hornbeam", "tree"],
  ilex: ["holly", "tree"],
  hedera: ["ivy", "tree"],
  juniperus: ["juniper", "tree"],
  poaceae: ["grasses", "open"],
  gramineae: ["grasses", "open"],
  calluna: ["heather", "open"],
  ericaceae: ["heaths", "open"],
  cyperaceae: ["sedges", "open"],
  plantago: ["plantain", "open"],
  rumex: ["docks", "open"],
  pteridium: ["bracken", "open"],
};
export const english = (name: string, m: Material): string => {
  const e = PLANTS[name.toLowerCase().split(" ")[0]!]?.[0];
  return e && new RegExp(`\\b${e.replace(/(?:es|s)$/, "")}`, "i").test(text(m)) ? cap(e) : name;
};
/** The columns of counts whose shares the write-up speaks of, and those it keeps out of the sum. */
export function coreCols(t: Table, L: Line, m: Material): { C: Col[]; out: Col[] } | null {
  if (L.kind !== "up" || t.n > 200) return null;
  const T = text(m),
    C = measured(t, L, m).filter((c) => !UP.test(words(c)));
  if (C.length < 5 || !/%|\bper ?cent|\bshares?\b|\bproportion/i.test(T)) return null;
  if (C.some((c) => !!called(c, m).unit || vals(c).some((v) => v < 0 || v % 1 !== 0))) return null;
  const out = C.filter((c) => {
    const w = called(c, m).name.split(" ")[0]!;
    return (
      m.sentences.some(
        (s) =>
          new RegExp(`\\b${esc(w)}`, "i").test(s.text) &&
          /\b(?:left out|excluded|outside|not (?:in|part of|included in)) (?:of |from )?(?:the |that )?(?:sum|total)/i.test(s.text),
      ) || (t.over ?? []).some((s) => new RegExp(`\\b${esc(w)}\\b.*\\bnot in the sum`, "i").test(s))
    );
  });
  return { C: C.filter((c) => !out.includes(c)), out };
}
/** "Trees and shrubs make up 94% at 120 cm and 38% at 8 cm": the columns side by side whose shares come to that, where one run of them does at every place it is given. */
export function togetherIn(C: readonly Col[], L: Line, t: Table, m: Material): { name: string; from: number; to: number } | null {
  const rows = kept(t),
    whole = rows.map((i) => C.reduce((n, c) => n + (has(c, i) ? c.num![i]! : 0), 0)),
    given: { name: string; row: number; v: number }[] = [];
  for (const s of m.sentences) {
    const called1 = [...s.text.matchAll(/\b([a-z]{3,} (?:and|or|&) [a-z]{3,})\b/gi)];
    for (const q of s.text.matchAll(/(\d+(?:\.\d+)?) ?%/g)) {
      const who = called1.filter((w) => w.index < q.index && q.index - w.index < 120).at(-1),
        near = `${s.text.slice(q.index + q[0].length).split(/%/)[0]} `,
        at = /\bat (\d+(?:\.\d+)?)/i.exec(near) ?? /\b(?:by|at) (\d+(?:\.\d+)?) ?[a-z]*m\b/i.exec(s.text.slice(0, q.index)),
        row = at ? rows.findIndex((i) => L.col.num![i] === Number(at[1])) : -1;
      if (who && row >= 0) given.push({ name: who[1]!, row, v: Number(q[1]) });
    }
  }
  const names = [...new Set(given.map((g) => g.name.toLowerCase()))];
  for (const name of names) {
    const G = given.filter((g) => g.name.toLowerCase() === name),
      hits: [number, number][] = [];
    if (G.length < 2) continue;
    for (let a = 0; a < C.length; a++)
      for (let b = a + 1; b < C.length; b++)
        if (
          G.every(
            (g) =>
              Math.abs((100 * C.slice(a, b + 1).reduce((n, c) => n + (has(c, rows[g.row]!) ? c.num![rows[g.row]!]! : 0), 0)) / whole[g.row]! - g.v) <
              0.75,
          )
        )
          hits.push([a, b]);
    if (hits.length === 1) return { name: cap(name), from: hits[0]![0], to: hits[0]![1] };
  }
  return null;
}

/* ---------------- beds ---------------- */

const GRAIN: [RegExp, number][] = [
  [/\b(?:clay|mud(?:stone)?|claystone|shale)\b/i, 0],
  [/\bsilt(?:stone)?\b/i, 1],
  [/\bvery ?fine\b|^v\.? ?f/i, 2],
  [/\bfine\b|^f$/i, 3],
  [/\bmedium\b|^m$/i, 4],
  [/\bvery ?coarse\b|^v\.? ?c/i, 6],
  [/\bcoarse\b|^c$/i, 5],
  [/\b(?:granule|gravel|grit)\w*/i, 7],
  [/\bpebble\w*|\bconglomerate\b/i, 8],
  [/\b(?:cobble|boulder)\w*/i, 9],
];
export const GRAINS = ["clay", "silt", "very fine", "fine", "medium", "coarse", "very coarse", "gravel", "pebbles", "cobbles"];
export const grainOf = (s: string): number | null => {
  const w = s.trim();
  return (/very ?coarse|^v\.? ?c/i.test(w) ? 6 : (GRAIN.find(([re]) => re.test(w))?.[1] ?? null)) as number | null;
};
export type Beds = {
  /** How thick each is, or the depths it starts and ends at. */ thick?: Col;
  top?: Col;
  base?: Col;
  grain: Col;
  rock?: Col;
  name?: Col;
};
export function bedsOf(t: Table): Beds | null {
  if (t.n < 6 || t.n > 200) return null;
  const C = t.cols.filter((c) => !c.made),
    thick = C.find((c) => !!c.num && /\bthick(?:ness)?\b/i.test(words(c)) && vals(c).every((v) => v > 0)),
    grain = C.find((c) => /\bgrain/i.test(words(c)) && c.raw.filter((r) => grainOf(r) !== null).length >= t.n * 0.6);
  // A borehole's log gives the depth each layer starts and ends at: the next one starts where this one ends.
  const pair =
    thick || !grain
      ? null
      : C.flatMap((a) => C.map((b) => [a, b] as const)).find(
          ([a, b]) =>
            !!a.num &&
            !!b.num &&
            /\b(?:from|top|start)\b/i.test(words(a)) &&
            /\b(?:to|base|bottom|end)\b/i.test(words(b)) &&
            vals(a).length === t.n &&
            vals(b).length === t.n &&
            b.num.every((v, i) => v > a.num![i]! && (i === t.n - 1 || Math.abs(a.num![i + 1]! - v) < 1e-6)),
        );
  if ((!thick && !pair) || !grain || (thick && vals(thick).length < t.n)) return null;
  const rock =
      C.find((c) => c !== grain && /\b(?:litholog\w*|rock|sediment|soil|type|material)\b/i.test(words(c)) && !c.num) ??
      (pair
        ? C.find((c) => c !== grain && /\b(?:unit|layer|stratum|strata|formation|geology|description|deposit)\b/i.test(words(c)) && !c.num)
        : undefined),
    base = pair ? pair[1] : C.find((c) => !!c.num && /\bbase\b|\bbottom\b/i.test(words(c))),
    name = C.find((c) => c !== thick && c !== rock && /\b(?:bed|unit|layer|horizon)\b/i.test(words(c)) && new Set(c.raw).size === t.n);
  return { ...(thick ? { thick } : { top: pair![0] }), grain, ...(rock ? { rock } : {}), ...(base ? { base } : {}), ...(name ? { name } : {}) };
}

/* ---------------- a file with a column for the place ---------------- */

export type Wide = { t: Table; places: string[]; things: Col[]; at: Col[][] };
const WIDE = new WeakMap<Table, Wide | null>();
/** "Pond, week, temperature, oxygen": two or three places one under another in a file, each measured at the same steps. The same table with a column for each thing in each place, which is how strips stand side by side. */
export function wideOf(t: Table, m: Material): Wide | null {
  const had = WIDE.get(t);
  if (had !== undefined) return had;
  const w = widen(t, m);
  WIDE.set(t, w);
  return w;
}
function widen(t: Table, m: Material): Wide | null {
  if (t.n < 12 || t.n > 3000 || lineOf(t)) return null;
  for (const by of t.cols.slice(0, 4)) {
    if (by.made || by.type !== "group" || by.num || !by.levels || !by.lv || by.levels.length < 2 || by.levels.length > 3 || by.gaps) continue;
    const subs = by.levels.map((_, k) => ({ ...t, keep: Uint8Array.from(t.keep, (v, i) => (v && by.lv![i] === k ? 1 : 0)) })),
      rows = subs.map(kept),
      L = subs.map((q, k) => (rows[k]!.length < 6 ? null : lineOf({ ...q, cols: q.cols.filter((c) => c !== by) }))),
      one = L[0];
    if (!one || one.clock || L.some((l) => !l || l.col !== one.col)) continue;
    const x = one.col,
      val = (i: number) => (x.levels && x.lv ? x.lv[i]! : x.num![i]!),
      X = [...new Set(rows.flat().map(val))].sort((a, b) => a - b);
    // Places measured at other times than each other don't share one line.
    if (rows.some((l) => l.length < X.length * 0.8)) continue;
    const C = measured({ ...t, cols: t.cols.filter((c) => c !== by) }, one, m);
    if (C.length < 2 || C.length * by.levels.length > 9) continue;
    const at = X.map((v) => rows.map((l) => l.find((i) => val(i) === v))),
      pick = (c: Col, R: readonly (number | undefined)[], name: string): Col => ({
        ...c,
        ...(c !== x && called(c, m).unit ? { unit: called(c, m).unit! } : {}),
        name,
        short: name,
        raw: R.map((i) => (i === undefined ? "" : (c.raw[i] ?? ""))),
        num: Float64Array.from(R, (i) => (i === undefined ? NaN : (c.num?.[i] ?? NaN))),
        ...(c.lv ? { lv: Int16Array.from(R, (i) => (i === undefined ? -1 : c.lv![i]!)) } : {}),
        gaps: R.filter((i) => i === undefined || !has(c, i)).length,
      }),
      line = pick(
        x,
        at.map((l) => l.find((i) => i !== undefined)),
        x.name,
      ),
      cols = by.levels.map((p, k) =>
        C.map((c) =>
          pick(
            c,
            at.map((l) => l[k]),
            `${p} ${c.name}`,
          ),
        ),
      );
    return {
      t: { ...t, n: X.length, cols: [line, ...cols.flat()], keep: new Uint8Array(X.length).fill(1), left: [] },
      places: by.levels,
      things: C,
      at: cols,
    };
  }
  return null;
}

/* ---------------- what is offered ---------------- */

/** A number set for each test, a few values over and over: its rows are tests of one thing after another, and what comes out of them is no reading along the time they were run. */
const settings = (t: Table, L: Line): boolean =>
  t.cols.some((c) => {
    if (c.made || c === L.col || c === L.clock || c.type !== "group" || !c.num || vals(c).length < t.n * 0.95) return false;
    // Each value of a setting is tried about as often as the next. A gauge that mostly reads nothing isn't one.
    const V = vals(c),
      kinds = [...new Set(V)];
    return kinds.length > 1 && kinds.length * 8 <= t.n && kinds.every((k) => V.filter((v) => v === k).length * kinds.length * 3 >= t.n);
  });
const PULL = [/\b(?:load|force|stress)\b/i, /\b(?:extension|strain|stretch|elongation|displacement)\b/i];
/** Whether the write-up holds one of two things against a level, or says that one came after the other: only the strips mark either. */
const apart = (C: readonly Col[], H: readonly { name: string; unit?: string }[], m: Material): boolean =>
  H.some(
    (h, k) =>
      levelsOf(
        h.name,
        h.unit,
        vals(C[k]!),
        H.filter((o) => o !== h).map((o) => o.name),
        m,
        H.every((o) => o === h || o.unit !== h.unit),
      ).length,
  ) ||
  m.sentences.some(
    (s) =>
      /\b(?:after|later than|before|behind|lag(?:s|ged)?)\b/i.test(s.text) &&
      /\b(?:peak\w*|highest|lowest|maximum|lag\w*)\b/i.test(s.text) &&
      H.every(
        (h) =>
          spokenAt(
            h.name,
            H.filter((o) => o !== h).map((o) => o.name),
            s.text,
          ) >= 0,
      ),
  );
const LONG_UNIT = /^(?:m|cm|mm|km|ft|metres?)$/i;
const over = (l: readonly string[]): string => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
const fit = (head: string, names: readonly string[], tail: string): string => {
  if (names.length === 2 && `${head}${over(names)}${tail}`.split(/\s+/).length > 14)
    return `${head}${over(names)}${tail.split(",")[0]}`.split(/\s+/).slice(0, 14).join(" ");
  for (let k = names.length; k > 1; k--) {
    const s = `${head}${over(k < names.length ? [...names.slice(0, k - 1), "more"] : names)}${tail}`;
    if (s.split(/\s+/).length <= 14) return s;
  }
  return `${head}each thing measured${tail}`;
};
export function offersIn(t: Table, m: Material): Offer[] {
  const beds = bedsOf(t),
    put = (as: As, parts: Record<string, string>, says: string, set: Offer["set"] = {}): Offer => ({
      form: "tracks",
      table: t.id,
      parts,
      set: { as, ...set },
      says,
    });
  if (beds)
    return [
      put(
        "beds",
        {
          ...(beds.thick ? { thick: beds.thick.name } : { top: beds.top!.name, base: beds.base!.name }),
          grain: beds.grain.name,
          ...(beds.rock ? { rock: beds.rock.name } : {}),
          ...(beds.name ? { name: beds.name.name } : {}),
        },
        "every bed at its true thickness, as wide as its grains are coarse",
        { first: true },
      ),
    ];
  const L = lineOf(t);
  if (!L) {
    const w = wideOf(t, m);
    if (!w) return [];
    const x = lineOf(w.t)!,
      things = w.things.map((c) => called(c, m).name);
    // One unit for all of them, or things the write-up never speaks of, is no comparison of places.
    if (new Set(w.things.map((c) => called(c, m).unit ?? "")).size < 2 || w.things.filter((c) => spoken(c, w.things, m)).length < 2) return [];
    return [
      put(
        x.kind === "up" ? "core" : "strips",
        { x: x.col.name, ...Object.fromEntries(w.at.flat().map((c, k) => [`m${k}`, c.name])) },
        fit("", things.map(lower), `, ${over(w.places)} side by side`),
        { places: w.places, things, long: true, first: true },
      ),
    ].filter((o) => o.set!.as === "strips");
  }
  if (settings(t, L)) return [];
  // How deep a search or a cut in a tree goes isn't how deep the ground is.
  if (
    L.kind === "up" &&
    !LONG_UNIT.test(called(L.col, m).unit ?? "") &&
    !/\b(?:depths?|heights?|altitudes?)\b[^.]{0,40}\d ?(?:m|cm|mm|km|metres)\b|\d ?(?:m|cm|mm|metres) (?:deep|high|depth|up|down)\b/i.test(text(m))
  )
    return [];
  const along = low(L.kind === "time" ? "time" : called(L.col, m).name),
    core = coreCols(t, L, m);
  if (core) {
    const parts = Object.fromEntries(core.C.slice(0, 12).map((c, k) => [`m${k}`, c.name]));
    return [put("core", { x: L.col.name, ...parts }, `share of each kind at every ${along}, a strip for each, side by side`, { first: true })];
  }
  const kites = kiteCols(t, L, m);
  if (kites.length && comeAndGo(kites))
    return [
      put(
        "kite",
        { x: L.col.name, ...Object.fromEntries(pick(kites, 8, m).map((c, k) => [`m${k}`, c.name])) },
        `how much of each kind there is ${/^distance/.test(along) || L.kind === "way" ? "along the way" : `at each ${along}`}, a shape for each`,
        { first: true },
      ),
    ];
  const all = measured(t, L, m);
  if (all.length < 2) return [];
  const bode = L.kind === "freq" ? bodeIn(t, m) : null;
  if (bode)
    return [
      put(
        "strips",
        { x: L.col.name, m0: bode.gain.name, m1: bode.phase.name, ...(bode.from ? { from: bode.from.name } : {}) },
        bode.set.f0
          ? "gain and phase over one scale of frequency, measured beside calculated"
          : "gain and phase over one scale of frequency, a strip each",
      ),
    ];
  const P = placesOf(all, m);
  if (P)
    return [
      put(
        "strips",
        { x: L.col.name, ...Object.fromEntries(P.at.flat().map((c, k) => [`m${k}`, c.name])) },
        fit(
          "",
          P.things.map((q) => low(q.name)),
          ` through the ${along === "time" ? "year" : along}, ${over(P.places)} side by side`,
        ),
        { places: P.places, things: P.things.map((q) => q.name), first: true },
      ),
    ];
  const pairs = endsOf(all),
    seconds = pairs.map(([, b]) => b),
    ones = all.filter((c) => !seconds.includes(c)),
    said = ones.filter((c) => spoken(c, ones, m)),
    H = ones.map((c) => called(c, m)),
    things = new Set(H.map((h) => h.unit ?? ""));
  // One unit for all of them is a family of lines on one scale, and the write-up has to speak of two of them at least.
  if (things.size < 2 || said.length < 2) return [];
  if (!H.some((h) => h.unit)) return [];
  // A sample pulled till it breaks is its load against its stretch, and two readings that share a clock or a depth have a picture in curve already.
  if (ones.length === 2 && (PULL.every((re) => ones.some((c) => re.test(words(c)))) || (!apart(ones, H, m) && pairOf.offers(t, m).length))) return [];
  const use = pick(ones, MOST, m),
    parts: Record<string, string> = { x: L.col.name, ...(L.clock ? { clock: L.clock.name } : {}) };
  use.forEach((c, k) => (parts[`m${k}`] = c.name));
  for (const [a, b] of pairs) if (use.includes(a)) parts[`e${use.indexOf(a)}`] = b.name;
  const upright = L.kind === "up",
    say1 = (c: Col) => lower(pairs.some(([a]) => a === c) ? pairName(called(c, m).name) : called(c, m).name);
  return [
    put(
      upright ? "core" : "strips",
      parts,
      fit(
        "",
        use.map(say1),
        upright
          ? ` ${/height|altitude|elevation/.test(along) ? "up" : "down"} the ${along}, side by side`
          : ` along one ${L.kind === "time" ? "time" : L.kind === "freq" ? "frequency" : "distance"}, a strip each`,
      ),
      { ...(ones.length > use.length ? { more: ones.length - use.length } : {}), ...(apart(ones, H, m) ? { first: true } : {}) },
    ),
  ];
}
/** The ones the write-up speaks of, in the order of the file, and the first of the rest while there is room. */
function pick(C: readonly Col[], most: number, m: Material): Col[] {
  if (C.length <= most) return [...C];
  const said = C.filter((c) => spoken(c, C, m)),
    take = [...said, ...C.filter((c) => !said.includes(c))].slice(0, most);
  return C.filter((c) => take.includes(c));
}
/** Readings the write-up calls false: by a reading of theirs that leaps away and comes straight back, or by the moment it gives. */
export function falseOnes(c: Col, t: Table, m: Material, name: string, others: readonly string[]): number[] {
  // The write-up says which thing read false. A shower or a burst that comes and goes by itself is no fault of the gauge's.
  const told = m.sentences.filter((s) => FALSE.test(s.text)).map((s) => s.text.replace(/\b(?:no|without(?: any)?) [a-z]+/gi, "")),
    at = lineOf(t),
    // "The reading at 02:00": a row whose own time the sentence gives is the one it means, whatever else it names.
    timed = (r: number) => {
      const clock = /\b\d{1,2}:\d\d\b/.exec(`${at?.clock?.raw[r] ?? ""} ${at?.col.raw[r] ?? ""}`)?.[0].padStart(5, "0");
      return !!clock && told.some((s) => [...s.matchAll(/\b\d{1,2}:\d\d\b/g)].some((q) => q[0].padStart(5, "0") === clock));
    },
    mine = told.some((s) => spokenAt(name, others, s) >= 0),
    theirs = told.some((s) => others.some((o) => spokenAt(o, [name], s) >= 0)),
    comes = vals(c).filter((v) => v === c.num![0]).length > t.n * 0.6;
  const rows = Array.from({ length: t.n }, (_, i) => i);
  return strays(
    rows.map((i) => (has(c, i) ? c.num![i]! : null)),
    m,
  ).filter((r) => timed(r) || (!comes && (mine || !theirs)));
}
