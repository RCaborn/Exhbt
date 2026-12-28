import { cellNumber, has, kept, list, number, portions, squash } from "./kit";
import type { Col } from "../table";
import { hourOf } from "../hour";
import { written } from "../written";
import { shortFor } from "./short-for";
import type { Material, Table } from "./types";

/** Reading things that come round again: directions, hours of the day and months of the year, and the stretch of the round that words speak of. */
export type Kind = "compass" | "hour" | "month";
/** How long one round is: 360 degrees, 24 hours, 12 months. */
export const ROUND: Record<Kind, number> = { compass: 360, hour: 24, month: 12 };
/** The place on the round, from nought up to its length. */
export const wrapped = (v: number, round: number): number => ((v % round) + round) % round;

/* ---------------- the compass ---------------- */

const POINTS = [
  "north",
  "north-north-east",
  "north-east",
  "east-north-east",
  "east",
  "east-south-east",
  "south-east",
  "south-south-east",
  "south",
  "south-south-west",
  "south-west",
  "west-south-west",
  "west",
  "west-north-west",
  "north-west",
  "north-north-west",
];
/** The nearest of so many points of the compass, in words. */
export const pointOf = (deg: number, of: 4 | 8 | 16 = 8): string => POINTS[(Math.round(wrapped(deg, 360) / (360 / of)) % of) * (16 / of)]!;
/** "NNE", "North East", "north-easterly", "N45E", "52\u00b0", "052": a direction in degrees, and whether it was given in words. */
export function dirOf(raw: string): { at: number; word: boolean; step: number } | null {
  const s = squash(raw)
    .replace(/\s*(?:deg(?:rees?)?|\u00b0T?|\u00ba)$/i, "")
    .trim();
  if (!s) return null;
  const q = /^([NS])\s?(\d{1,2}(?:\.\d+)?)\s?[\u00b0\u00ba]?\s?([EW])$/i.exec(s);
  if (q) {
    const d = Number(q[2]),
      n = /n/i.test(q[1]!),
      e = /e/i.test(q[3]!);
    return d > 90 ? null : { at: wrapped(n ? (e ? d : -d) : e ? 180 - d : 180 + d, 360), word: false, step: 1 };
  }
  if (/^\d/.test(s)) {
    const c = cellNumber(s);
    return c && c.v >= 0 && c.v <= 360 ? { at: c.v % 360, word: false, step: 1 } : null;
  }
  const w = s
      .toLowerCase()
      .replace(/(?:erly|ern)\b/g, "")
      .replace(/[\s.-]+/g, ""),
    short = w.replace(/north/g, "n").replace(/south/g, "s").replace(/east/g, "e").replace(/west/g, "w");
  if (!/^[nsew]{1,3}$/.test(short)) return null;
  const k = POINTS.findIndex(
    (p) =>
      p
        .split("-")
        .map((x) => x[0])
        .join("") === short,
  );
  return k < 0 ? null : { at: k * 22.5, word: true, step: k % 2 ? 22.5 : k % 4 ? 45 : 90 };
}
const ONE = "(?:(?:north|south)(?:[- ]?(?:north|south))?[- ]?(?:east|west)|(?:east|west)[- ](?:north|south)[- ](?:east|west)|north|south|east|west)",
  DIR = `${ONE}(?:erly|ern|wards?)?|\\b(?:[NS][NS]?[EW]|[EW][NS][EW])\\b`;

/* ---------------- times ---------------- */

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const monthName = (k: number, short = false): string => {
  const m = MONTHS[wrapped(Math.floor(k + 1e-6), 12)]!;
  return short ? m.slice(0, 3) : m;
};
const monthAt = (w: string): number =>
  MONTHS.findIndex(
    (m) =>
      w.length > 2 &&
      m.toLowerCase().startsWith(
        w
          .toLowerCase()
          .replace(/\.$/, "")
          .replace(/^sept$/, "sep"),
      ),
  );
/** "6 pm", "noon", "5.30 pm". */
export const hourName = (h0: number): string => {
  const m = Math.round(wrapped(h0, 24) * 60) % 1440,
    h = Math.floor(m / 60),
    r = m % 60;
  return !r && !h ? "midnight" : !r && h === 12 ? "noon" : `${h % 12 || 12}${r ? `.${String(r).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
};
const LENGTHS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** A day as months since the year began: 14 February is 1.46. */
const monthOfDay = (d: number): number => {
  const t = new Date(Math.floor(d) * 86_400_000),
    m = t.getUTCMonth();
  return Math.min(m + 0.999, m + (t.getUTCDate() - 0.5) / LENGTHS[m]!);
};

/* ---------------- the stretch words speak of ---------------- */

/** From `a` round to `b`, clockwise, and what words call it. `also` are the other ends the same words are used with. */
export type Zone = {
  a: number;
  b: number;
  said: string;
  /** Where in the words it was found. */ at: number;
  also: [number, number][];
  /** One direction, and no stretch between two. */ one?: boolean;
};
const around = (c: number, half: number): [number, number] => [wrapped(c - half, 360), wrapped(c + half, 360)];
const PARTS: [RegExp, string, [number, number][]][] = [
  [
    /\b(?:in |during )?the (?:small|early) hours\b/i,
    "in the small hours",
    [
      [0, 5],
      [0, 6],
      [1, 5],
      [0, 4],
    ],
  ],
  [
    /\b(?:over ?night|at night|(?:in|during) the night|night[- ]?time)\b/i,
    "at night",
    [
      [22, 6],
      [21, 6],
      [23, 6],
      [0, 6],
      [20, 6],
      [22, 7],
      [23, 7],
      [21, 5],
    ],
  ],
  [
    /\b(?:in the )?evenings?\b/i,
    "in the evening",
    [
      [18, 24],
      [17, 24],
      [17, 23],
      [18, 23],
      [17, 21],
      [18, 22],
      [17, 22],
      [16, 22],
    ],
  ],
  [
    /\b(?:in the )?afternoons?\b/i,
    "in the afternoon",
    [
      [12, 18],
      [12, 17],
      [13, 17],
      [13, 18],
    ],
  ],
  [
    /\b(?:in the )?mornings?\b/i,
    "in the morning",
    [
      [6, 12],
      [5, 12],
      [7, 12],
      [0, 12],
      [8, 12],
      [6, 10],
      [7, 10],
    ],
  ],
];
const SEASONS: [RegExp, string, [number, number][]][] = [
  [
    /\bwinters?\b/i,
    "in winter",
    [
      [11, 2],
      [10, 3],
      [11, 3],
    ],
  ],
  [
    /\bspring(?:time)?\b(?!s\b)/i,
    "in spring",
    [
      [2, 5],
      [3, 6],
    ],
  ],
  [
    /\bsummers?\b/i,
    "in summer",
    [
      [5, 8],
      [4, 8],
      [5, 9],
    ],
  ],
  [
    /\bautumns?\b/i,
    "in autumn",
    [
      [8, 11],
      [9, 12],
    ],
  ],
];

/** Every stretch of the round these words speak of, in the order they speak of them. */
export function zones(text: string, kind: Kind, both = false): Zone[] {
  const out: Zone[] = [],
    put = (z: Zone, len: number) => {
      if (!out.some((q) => z.at < q.at + (q as Zone & { len: number }).len && z.at + len > q.at)) out.push(Object.assign(z, { len }));
    },
    all = (re: RegExp) => [...text.matchAll(re)];
  if (kind === "compass") {
    for (const m of all(new RegExp(`\\b(\\d{1,3})\\s?\u00b0?\\s?(?:and|to|\\u2013|-)\\s?(\\d{1,3})\\s?(?:\u00b0|degrees)`, "gi"))) {
      const a = Number(m[1]),
        b = Number(m[2]);
      if (a <= 360 && b <= 360) put({ a: a % 360, b: b % 360, said: `between ${a}\u00b0 and ${b}\u00b0`, at: m.index, also: [] }, m[0].length);
    }
    const place = (i: number, s: string) =>
      /^[A-Z]/.test(s) &&
      /[a-z]/.test(s) &&
      (/^\s[A-Z][a-z]/.test(text.slice(i + s.length)) || /^(?:ern|ernmost)\b/.test(text.slice(i + s.length))); /* "North Wales" is a place */
    // "between north and east", "north to east", "north, north-east or east".
    for (const m of all(
      new RegExp(`\\b(${DIR})((?:,\\s(?:${DIR}))*)-?\\s?(?:,\\s?)?(?:and|to|or|through to|\\u2013|-to-)\\s(?:the\\s)?(${DIR})\\b`, "gi"),
    )) {
      const l = [m[1]!, ...m[2]!.split(/,\s*/).filter(Boolean), m[3]!].map((w) => dirOf(w)?.at);
      if (l.some((v) => v === undefined) || place(m.index, m[1]!)) continue;
      let a = l[0]!,
        b = l.at(-1)!;
      const way = wrapped(b - a, 360);
      if (both && way === 180) {
        const [x, y] = around(a, 22.5);
        put(
          {
            a: x,
            b: y,
            said: `${pointOf(a, 16)} to ${pointOf(b, 16)}`,
            at: m.index,
            also: [around(a, 15), around(a, 45), around(a, 11.25)],
            one: true,
          },
          m[0].length,
        );
        continue;
      }
      if (way > 180) [a, b] = [b, a];
      const wide = l.length > 2 || /\bor\b/i.test(m[0]);
      put(
        {
          a,
          b,
          said: `between ${pointOf(a, 16)} and ${pointOf(b, 16)}`,
          at: m.index,
          also: [
            [wrapped(a - 22.5, 360), wrapped(b + 22.5, 360)],
            [wrapped(a - 11.25, 360), wrapped(b + 11.25, 360)],
          ],
          ...(wide ? {} : {}),
        },
        m[0].length,
      );
    }
    for (const m of all(new RegExp(`\\b(${DIR})\\b`, "gi"))) {
      const d = dirOf(m[1]!.replace(/wards?$/i, ""));
      if (!d || place(m.index, m[1]!)) continue;
      const more = /^[- ](?:quarter|quadrant)/i.test(text.slice(m.index + m[0].length)),
        half = [22.5, 45, 11.25, 90, 15, 10];
      if (more) half.unshift(45);
      const [f, ...r] = half.map((h) => around(d.at, h));
      put({ a: f![0], b: f![1], said: pointOf(d.at, 16), at: m.index, also: r, one: true }, m[0].length);
    }
  } else if (kind === "hour") {
    const T = "(?:\\d{1,2}(?:[:.][0-5]\\d)?\\s?(?:[ap]\\.?m\\b\\.?|o['\\u2019]clock)|\\d{1,2}:[0-5]\\d|(?:12 )?(?:noon|midday|midnight))",
      v = (s: string) => hourOf(s.replace(/\./g, (c, i: number) => (/\d/.test(s[i + 1] ?? "") ? ":" : ""))),
      said = (a: number, b: number) => `between ${hourName(a)} and ${hourName(b)}`;
    for (const m of all(new RegExp(`(${T}|\\d{1,2}(?:[:.][0-5]\\d)?)\\s?(?:and|to|until|till|\\u2013|-)\\s?(${T})`, "gi"))) {
      const b = v(m[2]!);
      let a = v(m[1]!);
      if (a === null && b !== null) {
        const h = Number(m[1]!.replace(/[:.]\d\d/, "")),
          pm = /p/i.test(m[2]!) || b === 0;
        a = h <= 12 ? (h % 12) + (pm && (h % 12) + 12 < (b || 24) ? 12 : 0) : null;
      }
      if (a !== null && b !== null) put({ a, b: b || 24, said: said(a, b), at: m.index, also: [] }, m[0].length);
    }
    for (const m of all(new RegExp(`\\b(before|by|after|from|past|since)\\s(${T})`, "gi"))) {
      const h = v(m[2]!);
      if (h !== null)
        put(
          /before|by/i.test(m[1]!)
            ? h
              ? {
                  a: 0,
                  b: h,
                  said: `before ${hourName(h)}`,
                  at: m.index,
                  also:
                    h <= 5
                      ? [
                          [12, h],
                          [18, h],
                        ]
                      : [
                          [5, h],
                          [6, h],
                        ],
                }
              : {
                  a: 12,
                  b: 24,
                  said: "before midnight",
                  at: m.index,
                  also: [
                    [18, 24],
                    [5, 24],
                  ],
                } /* the whole day is before midnight, and nobody means that */
            : {
                a: h,
                b: h ? 24 : 6,
                said: `after ${hourName(h)}`,
                at: m.index,
                also: h
                  ? [
                      [h, 5],
                      [h, 6],
                    ]
                  : [
                      [0, 5],
                      [0, 12],
                    ],
              },
          m[0].length,
        );
    }
    for (const m of all(new RegExp(`(${T})`, "gi"))) {
      const h = v(m[1]!);
      if (h !== null)
        put(
          {
            a: h,
            b: h + 1,
            said: said(h, h + 1),
            at: m.index,
            also: [
              [wrapped(h - 0.5, 24), h + 0.5],
              [wrapped(h - 1, 24), h + 1],
            ],
            one: true,
          },
          m[0].length,
        );
    }
    for (const [re, w, l] of PARTS)
      for (const m of all(new RegExp(re.source, "gi"))) put({ a: l[0]![0], b: l[0]![1], said: w, at: m.index, also: l.slice(1) }, m[0].length);
  } else {
    const M = `(?:${MONTHS.map((m) => `${m.slice(0, 3)}(?:${m.slice(3)}|t)?`)
      .join("|")
      .replace("May()?", "May")
      .replace("May(?:|t)?", "May")})\\b\\.?`;
    for (const m of all(new RegExp(`\\b(${M})\\s?(?:and|to|until|through to|\\u2013|-)\\s?(${M})`, "g"))) {
      const a = monthAt(m[1]!),
        b = monthAt(m[2]!);
      if (a >= 0 && b >= 0)
        put(
          {
            a,
            b: b + 1,
            said: wrapped(b - a, 12) === 1 ? `in ${monthName(a)} and ${monthName(b)}` : `from ${monthName(a)} to ${monthName(b)}`,
            at: m.index,
            also: [],
          },
          m[0].length,
        );
    }
    for (const m of all(new RegExp(`\\b(${M})`, "g"))) {
      const a = monthAt(m[1]!);
      if (a >= 0 && !(m[1] === "May" && !/\b(?:in|and|or|by|of|during)\s$/i.test(text.slice(0, m.index))))
        put({ a, b: a + 1, said: `in ${monthName(a)}`, at: m.index, also: [], one: true }, m[0].length);
    }
    for (const [re, w, l] of SEASONS)
      for (const m of all(new RegExp(re.source, "gi"))) put({ a: l[0]![0], b: l[0]![1], said: w, at: m.index, also: l.slice(1) }, m[0].length);
  }
  return out.sort((p, q) => p.at - q.at);
}
/** Whether a place on the round is in the stretch. A direction on its edge is in it; an hour on its last edge belongs to the next. A line that points both ways is in it with either end. */
export function inside(v: number, z: { a: number; b: number }, kind: Kind, both = false): boolean {
  const R = ROUND[kind],
    w = wrapped(z.b - z.a, R) || R,
    on = (x: number) => {
      const d = wrapped(x - z.a, R);
      return kind === "compass" ? d <= w + 1e-9 || d >= R - 1e-9 : d < w - 1e-9;
    };
  return on(v) || (both && on(v + R / 2));
}
export const widthOf = (z: { a: number; b: number }, kind: Kind): number => wrapped(z.b - z.a, ROUND[kind]) || ROUND[kind];
/** Words that claim more than half, or hardly any, of what they speak of. */
/** "The most" is only more than any other. */
export const saysMost = (t: string): boolean => MOST.test(t.replace(/\bthe most\b/gi, ""));
const MOST =
  /\b(?:most(?:ly)?(?! (?:often|common|likely|popular|frequent))|majority|mainly|more than half|over half|nearly all|almost all|largely)\b/i;
export const FEW = /\b(?:few|hardly any|rarely|scarcely|least|avoid\w*|almost none|barely)\b/i;
/** The way of taking the words that the numbers in them bear out: "north-east" may be an eighth of the compass or a quarter, and "40 of 61" says which was meant. */
export function settled(z: Zone, share: (q: { a: number; b: number }) => { n: number; of: number }, words: string): Zone {
  const nums = written(words),
    parts = portions(words),
    fits = (a: number, b: number): number => {
      const { n, of } = share({ a, b }),
        pc = of ? (100 * n) / of : 0;
      return (
        (nums.some((w) => w.unit !== "%" && w.v === n && n > 1) ? 4 : 0) +
        (nums.some((w) => w.unit === "%" && Math.abs(w.v - pc) <= 0.51) ? 4 : 0) +
        (parts.some((p) => p.holds(pc)) ? 2 : 0) +
        (saysMost(words) && pc > 50 ? 1 : 0)
      );
    };
  let best: [number, number] = [z.a, z.b],
    top = fits(z.a, z.b);
  for (const [a, b] of z.also) {
    const f = fits(a, b);
    if (f > top) {
      top = f;
      best = [a, b];
    }
  }
  return { ...z, a: best[0], b: best[1] };
}
/** What a stretch is called on the picture, its ends said wherever the word alone leaves them open. */
export function zoneSaid(z: { a: number; b: number; said: string }, kind: Kind): string {
  if (kind === "hour") return /^between/.test(z.said) ? z.said : `between ${hourName(z.a)} and ${hourName(z.b)}`;
  if (kind === "month") return /^in [a-z]/.test(z.said) ? `from ${monthName(z.a)} to ${monthName(z.b - 1)}` : z.said;
  return z.said;
}

/* ---------------- which columns hold it ---------------- */

const WAY =
    /\b(?:aspects?|bearings?|azimuths?|(?:wind[ _-]?)?dir(?:ection|n)?s?|headings?|orientations?|facing|faces|strikes?|trends?|compass|wind[ _]from|vanishing|lineations?|long[ _]axis|(?:dip|flow|flight|travel)[ _](?:direction|azimuth)|way|wd)\b/i,
  /** Angles that are read off a compass. A number under a short heading is a direction only where the write-up speaks of one. */ COMPASS =
    /\bcompass|\bdegrees?\b|\u00b0|\bazimuth|\bclockwise\b|\bclinometer\b/i,
  /** Words a heading may be short for. */ SHORT = ["bearing", "azimuth", "heading", "orientation", "direction", "aspect", "strike"],
  PLACE = /\b(?:region|area|branch|zone|country|county|district|side)\b/i,
  NOT_WAY = { test: (n: string): boolean => /\bratio\b/i.test(n) || (PLACE.test(n) && !/\b(?:facing|faces|aspect|bearing|direction)\b/i.test(n)) },
  /** A long axis in millimetres is a length. */ isAngle = (c: Col): boolean =>
    (!c.unit || /^[NSEW]{1,3}$/.test(c.unit) /* "67W" dips to the west */ || (/^(?:\u00b0|deg)/i.test(c.unit) && !/^\u00b0[CF]/i.test(c.unit))) &&
    !/[([]\s*(?:mm|cm|m|km|in|ft|g|kg|s|ms|min|%|\u00a3)\s*[)\]]/i.test(c.name);
/** Lines that point both ways. */
export const AXIS =
  /\b(?:strikes?|trends?|lineaments?|lineations?|long[ _]axis|axis|axes|axial|streets?|roads?|faults?|joints?|fractures?|cracks?|dykes?|drumlins?|ridges?)\b/i;
const COUNT =
    /^(?:n|no\.?|(?:n|no\.?|num) (?:of )?(?:days|times|people|trees|birds|records|cases|readings|calls|nights|visits|events|sightings)|counts?|freq(?:uency)?|total|tally|number(?: of .*)?|no\.? of .*|how many|times|days|hours|observations|obs|records|cases|.*\bcount)$/i,
  WHEN = /\b(?:time|hour|hr|when|logged|created|started?|arriv\w+|admitted|admission|opened|occurred|reported|timestamp|bed ?time|onset|born)\b/i,
  DAY = /\b(?:date|day|month|when|born|birth|dob|logged|created|occurred|reported|timestamp|admission|onset|sighted|seen)\b/i;
/** Sentences about where on the round things fall. */
const ABOUT: Record<Kind, RegExp> = {
  compass: new RegExp(`\\b(?:${ONE})(?:erly|ern|wards?)?\\b|\\b(?:mean|average) (?:direction|bearing|aspect|orientation)|\\bdirections?\\b`, "i"),
  hour: /\b(?:peak\w*|busiest|quietest|most|half|third|quarter|per cent|\d+%|more|fewer|average|mean|usual\w*|cluster\w*|only|\d+ of (?:the )?\d+)\b[^.]*\b(?:\d{1,2}(?:[:.]\d\d)?\s?[ap]\.?m\b|\d\d:\d\d|midnight|noon|midday|evenings?|nights?|overnight|mornings?|afternoons?|time of (?:the )?day|hours? of the day)|\b(?:\d{1,2}(?:[:.]\d\d)?\s?[ap]\.?m\b|\d\d:\d\d|midnight|noon|evenings?|nights?|overnight|mornings?|afternoons?)[^.]*\b(?:peak\w*|busiest|quietest|most|half|third|quarter|\d+%|\d+ of (?:the )?\d+)/i,
  month:
    /^(?=.*\b(?:peak\w*|busiest|quietest|commonest|most|fewest|few|more|favourite|highest|lowest|avoid\w*|half|thirds?|quarter|per cent|only|\d+ of (?:the )?\d+)\b|.*\d%)(?=.*\b(?:season(?:s|al|ality)?|winters?|springtime|summers?|autumns?|(?:in|of|every) spring|time of (?:the )?year|months? of the year)\b)|^(?=.*\b(?:peak\w*|busiest|quietest|favourite)\b)(?=.*\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\b)/i,
};
const speaks = (m: Material, kind: Kind): boolean =>
  (m.wrote ?? m.text).split(/(?<=[.!?])\s+|\n+/).some((s) => ABOUT[kind].test(kind === "hour" ? s.replace(ONCE, "") : s));
/** "That morning" is one day's, and says nothing of when things fall. */
const ONCE =
  /\b(?:that|this|one|next|last|same|good|first|final|(?:mon|tues|wednes|thurs|fri|satur|sun)day) (?:evenings?|nights?|mornings?|afternoons?)\b/gi;
/** Times and directions somebody laid out, and found nothing about: the same number of rows for every one of them, or one that goes with a thing the rows are of ("hotel A faces south"). */
function laidOut(t: Table, rows: readonly number[], c: Col, at: readonly (number | null)[]): boolean {
  const n = new Map<number, number>();
  for (const v of at) if (v !== null) n.set(v, (n.get(v) ?? 0) + 1);
  const tally = [...n.values()],
    top = Math.max(0, ...tally);
  if (n.size >= 6 && top > 1 && tally.filter((k) => k === top).length >= n.size * 0.9) return true;
  return (
    top > 1 &&
    t.cols.some((g) => {
      if (g === c || g.made || !g.levels || !g.lv || g.levels.length < 2 || g.levels.length > at.length / 3) return false;
      const own = g.levels.map(() => new Set<number>()),
        many = g.levels.map(() => 0);
      rows.forEach((i, k) => {
        const l = g.lv![i]!,
          v = at[k];
        if (l >= 0 && v !== null && v !== undefined) {
          own[l]!.add(v);
          many[l]!++;
        }
      });
      return own.every((q, l) => q.size === 1 && many[l]! >= 3);
    })
  );
}
/** When a form was sent in says when people had a minute, and no study is about that. */
const SENT = /\b(?:time ?stamp|submi\w+|start(?:ed)?|end(?:ed)?|record\w*|complet\w*|respon\w+)\b/i,
  SURVEY = /\b(?:surveys?|questionnaires?|online form|google forms?|respondents?)\b/i;
export type Found = {
  kind: Kind;
  col: Col;
  /** How many, where a row is a direction or an hour with its count. */ n?: Col;
  speed?: Col;
  /** Directions given in words, and how many points of the compass they tell apart. */ points?: 4 | 8 | 16;
  /** The step between the hours or months a table counts by. */ step?: number;
  both: boolean;
};
/** Where each row stands on the round: null for a gap or a word that says there was no direction. */
export const placeOf = (f: { kind: Kind; col: Col }, i: number): number | null => {
  const raw = f.col.raw[i] ?? "";
  if (f.kind === "compass") return dirOf(raw)?.at ?? null;
  if (f.kind === "hour") return hourOf(raw) ?? (/^\d{1,2}$/.test(raw.trim()) && Number(raw) < 24 ? Number(raw) : null);
  const k = monthAt(raw.trim());
  return k >= 0
    ? k + 0.5
    : f.col.type === "date" && has(f.col, i)
      ? monthOfDay(f.col.num![i]!)
      : /^\d{1,2}$/.test(raw.trim()) && Number(raw) >= 1 && Number(raw) <= 12
        ? Number(raw) - 0.5
        : null;
};
export const CALM = /^(?:calm|still|none|0|0\.0|vrb|variable|-+)?$/i;
export function findRound(t: Table, m: Material): Found[] {
  const rows = kept(t),
    out: Found[] = [],
    whole = (c: Col) => !!c.num && !c.unit && c.type !== "date" && rows.every((i) => !has(c, i) || (Number.isInteger(c.num![i]!) && c.num![i]! >= 0)),
    text = m.wrote ?? m.text;
  if (t.n < 4) return [];
  const name = (c: Col) => `${c.name} ${c.say ?? ""}`.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2"),
    own = t.cols.filter((c) => !c.made),
    counts = (c: Col) =>
      own.find((q) => q !== c && whole(q) && COUNT.test(squash(q.name.replace(/_/g, " ")))) ??
      (own.filter((q) => q !== c && !!q.num).length === 1
        ? own.find(
            (q) =>
              q !== c &&
              whole(q) &&
              (() => {
                const sum = rows.reduce((n, i) => n + (has(q, i) ? q.num![i]! : 0), 0);
                return (
                  (new RegExp(`\\b${number(sum)}\\b|\\b${sum}\\b`).test(text) ||
                    (/^[a-z]+s$/i.test(squash(q.name)) && new RegExp(`\\b${squash(q.name).toLowerCase()}\\b`).test(text.toLowerCase()))) &&
                  !/\b(?:mean|average|speed|temp\w*|height|score|rate|sales|degrees|metres|minutes|hours|pounds|views|%)\b/i.test(q.name)
                );
              })(),
          )
        : undefined);
  for (const c of own) {
    const at = (kind: Kind) => rows.map((i) => placeOf({ kind, col: c }, i)),
      filled = rows.filter((i) => c.raw[i]?.trim()).length;
    if (filled < 4 || (SENT.test(name(c)) && SURVEY.test(text))) continue;
    /* directions, under their own name or a short form of it: "brg" */
    const way = WAY.test(name(c)) || (isAngle(c) && !!c.num && COMPASS.test(text) && !!shortFor(c.name, text, SHORT));
    if ((isAngle(c) && way && !NOT_WAY.test(name(c))) || (c.type !== "number" && !NOT_WAY.test(name(c)))) {
      const D = rows.map((i) => dirOf(c.raw[i] ?? "")),
        got = D.filter((d) => !!d),
        words = got.filter((d) => d!.word),
        named = way,
        kinds = new Set(got.map((d) => d!.at)),
        hollow = rows.filter((i, k) => !D[k] && !CALM.test((c.raw[i] ?? "").trim())).length;
      const fits =
        got.length >= 4 &&
        hollow <= Math.max(1, rows.length * 0.05) &&
        kinds.size >= 3 &&
        (words.length === got.length
          ? named || (kinds.size >= 4 && /\b(?:fac(?:e|es|ed|ing)|aspect|wind|direction|bearing|compass)\b/i.test(text))
          : !words.length && named && Math.max(...kinds) > 45);
      if (
        fits &&
        speaks(m, "compass") &&
        !laidOut(
          t,
          rows,
          c,
          D.map((d) => d?.at ?? null),
        )
      ) {
        const single = kinds.size === got.length,
          n = single ? counts(c) : undefined,
          tally = [...kinds].map((k) => got.filter((d) => d!.at === k).length),
          planned =
            !words.length &&
            kinds.size <= 8 &&
            !single &&
            new Set(tally).size === 1 &&
            tally[0]! > 2; /* the angles somebody set, and measured nothing about */
        if (!planned && (single && words.length ? !!n && got.length <= 16 : got.length >= 8)) {
          const strike = AXIS.test(name(c)),
            all = [...kinds],
            both =
              (strike && (/\bstrikes?\b/i.test(name(c)) || Math.max(...all) <= 180)) ||
              (Math.max(...all) <= 180 &&
                !words.length &&
                got.length >= 15 &&
                AXIS.test(text) &&
                /\b(?:both ways|either way|axial|doubl\w+|orientations?)\b/i.test(text)) ||
              /\baxial\b/i.test(text),
            speed = own.find((q) => q !== c && !!q.num && /\b(?:speed|wind ?speed|ws|knots?|gust|force)\b/i.test(name(q)));
          const step = Math.min(...words.map((d) => d!.step));
          out.push({
            kind: "compass",
            col: c,
            both,
            ...(n ? { n } : {}),
            ...(speed && !n ? { speed } : {}),
            ...(words.length ? { points: step <= 22.5 ? 16 : step <= 45 ? 8 : 4 } : {}),
          });
          continue;
        }
      }
    }
    /* hours of a day */
    if (WHEN.test(name(c)) && speaks(m, "hour")) {
      const H = at("hour"),
        got = H.filter((v): v is number => v !== null);
      if (got.length >= filled * 0.95 && got.length >= 12 && !laidOut(t, rows, c, H)) {
        const kinds = new Set(got),
          single = kinds.size === got.length && got.every((v) => Number.isInteger(v)),
          n = single ? counts(c) : undefined,
          turns = got.filter((v, k) => !k || v !== got[k - 1]),
          steps = turns.slice(1).map((v, k) => Math.round(wrapped(v - turns[k]!, 24) * 60)),
          even = steps.length && Math.max(...[...new Set(steps)].map((s) => steps.filter((q) => q === s).length)) > steps.length * 0.8;
        const spread = [...Array(24)].filter((_, h) => got.some((v) => Math.floor(v) === h)).length;
        if (
          single
            ? n && (got.length === 24 || (got.length === 12 && got.every((v) => v % 2 === got[0]! % 2)))
            : !even && got.length >= 20 && spread >= 6 && (!/^\d{1,2}$/.test(c.raw[rows[0]!] ?? "") || /\bhour\b/i.test(name(c)))
        ) {
          out.push({
            kind: "hour",
            col: c,
            both: false,
            ...(n ? { n, step: got.length === 12 ? 2 : 1 } : !got.some((v) => v % 1) ? { step: 1 } : {}),
          });
          continue;
        }
      }
    }
    /* months of a year */
    if (DAY.test(name(c)) && speaks(m, "month")) {
      const M = at("month"),
        got = M.filter((v): v is number => v !== null);
      if (
        got.length < filled * 0.95 ||
        got.length < 12 ||
        laidOut(t, rows, c, c.type === "date" ? rows.map((i) => (has(c, i) ? c.num![i]! : null)) : M)
      )
        continue;
      const words = got.every((v) => v % 1 === 0.5) && c.type !== "date",
        single = words && new Set(got).size === got.length,
        n = single ? counts(c) : undefined,
        years = c.type === "date" ? new Set(rows.filter((i) => has(c, i)).map((i) => new Date(c.num![i]! * 864e5).getUTCFullYear())).size : 2;
      const gaps = c.type === "date" ? rows.slice(1).map((i, k) => Math.round(c.num![i]! - c.num![rows[k]!]!)) : [],
        even =
          gaps.length > 0 &&
          (Math.max(...[...new Set(gaps)].map((s) => gaps.filter((q) => q === s).length)) > gaps.length * 0.8 ||
            gaps.every((q) => q >= 28 && q <= 31));
      if (single ? !!n && got.length === 12 : !even && got.length >= 20 && years >= 1 && new Set(got.map(Math.floor)).size >= 6)
        out.push({ kind: "month", col: c, both: false, ...(n ? { n } : {}), ...(words ? { step: 1 } : {}) });
    }
  }
  return out;
}

/* ---------------- sums on a round ---------------- */

/** The average place and how closely things agree, from 0 (all ways at once) to 1 (all one way). Bearings are added up as arrows: 350 and 10 come out at 0. Lines that point both ways are doubled first, so that 5 and 175 agree. */
export function average(
  at: readonly number[],
  n: readonly number[],
  round: number,
  both = false,
): {
  at: number;
  r: number;
  n: number;
  /** How likely so close an agreement would be if every way were as likely as another (Rayleigh's test). */ p: number;
} {
  const k = ((both ? 2 : 1) * 2 * Math.PI) / round;
  let x = 0,
    y = 0,
    N = 0;
  at.forEach((v, i) => {
    x += n[i]! * Math.sin(v * k);
    y += n[i]! * Math.cos(v * k);
    N += n[i]!;
  });
  const r = N ? Math.hypot(x, y) / N : 0,
    R = r * N;
  return {
    at: wrapped(Math.atan2(x, y) / k, both ? round / 2 : round),
    r,
    n: N,
    p: N ? Math.min(1, Math.exp(Math.sqrt(1 + 4 * N + 4 * (N * N - R * R)) - (1 + 2 * N))) : 1,
  };
}
export { isAngle, list };
